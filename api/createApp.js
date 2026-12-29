const fastifyCors = require('@fastify/cors');
const fastifyRateLimit = require('@fastify/rate-limit');
const {
  extractBearerToken,
  parseLimit,
  parseCursor,
  parseEntryId,
  parseRawText,
  nextCursorForPage,
} = require('./lib/validation');
const { sanitizePolishedHtml, wrapUntrustedJournalText } = require('./lib/html');
const { systemPrompt } = require('./lib/systemPrompt');

function parseAllowedOrigins(value) {
  if (!value) {
    return ['http://localhost:8081', 'http://localhost:19006'];
  }
  return value
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
}

async function createApp(options = {}) {
  const supabase = options.supabase;
  const openai = options.openai;
  const logger = options.logger ?? true;
  const allowedOrigins = parseAllowedOrigins(options.allowedOrigin ?? process.env.ALLOWED_ORIGIN);

  if (!supabase) {
    throw new Error('createApp requires a Supabase client');
  }

  const fastify = require('fastify')({ logger });

  await fastify.register(fastifyCors, {
    origin: allowedOrigins,
  });

  await fastify.register(fastifyRateLimit, {
    max: 100,
    timeWindow: '15 minutes',
  });

  fastify.decorate('authenticate', async function authenticate(request, reply) {
    const token = extractBearerToken(request.headers.authorization);
    if (!token) {
      return reply.status(401).send({ error: 'Missing access token' });
    }
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser(token);
    if (error || !user) {
      return reply.status(401).send({ error: 'Invalid or expired session' });
    }
    request.user = user;
  });

  fastify.get('/health', async () => ({ ok: true }));

  fastify.get('/', async () => ({ hello: 'world' }));

  fastify.get('/api/entries', { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      const limitResult = parseLimit(request.query.limit);
      if (!limitResult.ok) {
        return reply.status(400).send({ error: limitResult.error });
      }
      const cursorResult = parseCursor(request.query.cursor);
      if (!cursorResult.ok) {
        return reply.status(400).send({ error: cursorResult.error });
      }

      let query = supabase
        .from('entries')
        .select('*, photos(*)')
        .eq('user_id', request.user.id)
        .order('date', { ascending: false })
        .limit(limitResult.limit);

      if (cursorResult.cursor) {
        query = query.lt('date', cursorResult.cursor);
      }

      const { data: entries, error: entriesError } = await query;

      if (entriesError) {
        request.log.error(entriesError);
        return reply.status(500).send({ error: 'Unable to load entries.' });
      }

      const page = entries ?? [];
      return { entries: page, nextCursor: nextCursorForPage(page, limitResult.limit) };
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ error: 'An unexpected error occurred.' });
    }
  });

  fastify.patch('/api/entries/:id', { preHandler: fastify.authenticate }, async (request, reply) => {
    const idResult = parseEntryId(request.params.id);
    if (!idResult.ok) {
      return reply.status(400).send({ error: idResult.error });
    }
    const textResult = parseRawText(request.body?.raw_text);
    if (!textResult.ok) {
      return reply.status(400).send({ error: textResult.error });
    }

    const { data, error } = await supabase
      .from('entries')
      .update({ raw_text: textResult.rawText, polished_html: null })
      .eq('id', idResult.id)
      .eq('user_id', request.user.id)
      .select()
      .maybeSingle();

    if (error) {
      request.log.error(error);
      return reply.status(500).send({ error: 'Unable to update entry.' });
    }
    if (!data) {
      return reply.status(404).send({ error: 'Entry not found.' });
    }
    return data;
  });

  fastify.delete('/api/entries/:id', { preHandler: fastify.authenticate }, async (request, reply) => {
    const idResult = parseEntryId(request.params.id);
    if (!idResult.ok) {
      return reply.status(400).send({ error: idResult.error });
    }

    const { data, error } = await supabase
      .from('entries')
      .delete()
      .eq('id', idResult.id)
      .eq('user_id', request.user.id)
      .select('id')
      .maybeSingle();

    if (error) {
      request.log.error(error);
      return reply.status(500).send({ error: 'Unable to delete entry.' });
    }
    if (!data) {
      return reply.status(404).send({ error: 'Entry not found.' });
    }
    return { success: true };
  });

  fastify.post('/api/entries/:id/polish', { preHandler: fastify.authenticate }, async (request, reply) => {
    try {
      if (!openai) {
        return reply.status(503).send({ error: 'Polish service is not configured.' });
      }

      const idResult = parseEntryId(request.params.id);
      if (!idResult.ok) {
        return reply.status(400).send({ error: idResult.error });
      }

      const { data: entry, error: fetchError } = await supabase
        .from('entries')
        .select('raw_text')
        .eq('id', idResult.id)
        .eq('user_id', request.user.id)
        .maybeSingle();

      if (fetchError || !entry) {
        return reply.status(404).send({ error: 'Entry not found.' });
      }

      const textResult = parseRawText(entry.raw_text);
      if (!textResult.ok) {
        return reply.status(400).send({ error: 'Entry has no text to polish.' });
      }

      const completion = await openai.chat.completions.create({
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: wrapUntrustedJournalText(textResult.rawText) },
        ],
        model: 'gpt-4o',
      });

      const polishedHtml = sanitizePolishedHtml(completion.choices?.[0]?.message?.content);
      if (!polishedHtml) {
        return reply.status(502).send({ error: 'Polish service returned an empty response.' });
      }

      const { data: updatedEntry, error: updateError } = await supabase
        .from('entries')
        .update({ polished_html: polishedHtml })
        .eq('id', idResult.id)
        .eq('user_id', request.user.id)
        .select()
        .maybeSingle();

      if (updateError) {
        request.log.error(updateError);
        return reply.status(500).send({ error: 'Unable to save polished entry.' });
      }
      if (!updatedEntry) {
        return reply.status(404).send({ error: 'Entry not found.' });
      }

      return updatedEntry;
    } catch (error) {
      request.log.error(error);
      return reply.status(500).send({ error: 'An unexpected error occurred.' });
    }
  });

  return fastify;
}

module.exports = { createApp, parseAllowedOrigins };
