function createMemorySupabase({ usersByToken, entries }) {
  const state = {
    entries: entries.map((entry) => ({ ...entry })),
  };

  function matches(row, filters) {
    return filters.every(([column, value]) => String(row[column]) === String(value));
  }

  return {
    auth: {
      async getUser(token) {
        const user = usersByToken[token];
        if (!user) {
          return { data: { user: null }, error: { message: 'invalid' } };
        }
        return { data: { user }, error: null };
      },
    },
    from(table) {
      if (table !== 'entries') {
        throw new Error(`Unexpected table ${table}`);
      }

      const query = {
        filters: [],
        action: 'select',
        payload: null,
        limitCount: null,
        ltFilter: null,
        wantSingle: false,
      };

      const builder = {
        select() {
          return builder;
        },
        insert(payload) {
          query.action = 'insert';
          query.payload = payload;
          return builder;
        },
        update(payload) {
          query.action = 'update';
          query.payload = payload;
          return builder;
        },
        delete() {
          query.action = 'delete';
          return builder;
        },
        eq(column, value) {
          query.filters.push([column, value]);
          return builder;
        },
        lt(column, value) {
          query.ltFilter = [column, value];
          return builder;
        },
        order() {
          return builder;
        },
        limit(count) {
          query.limitCount = count;
          return builder;
        },
        maybeSingle() {
          query.wantSingle = true;
          return builder;
        },
        single() {
          query.wantSingle = true;
          return builder;
        },
        then(resolve, reject) {
          return Promise.resolve()
            .then(() => execute())
            .then(resolve, reject);
        },
      };

      function execute() {
        let rows = state.entries.filter((row) => matches(row, query.filters));
        if (query.ltFilter) {
          const [column, value] = query.ltFilter;
          rows = rows.filter((row) => String(row[column]) < String(value));
        }
        rows = [...rows].sort((a, b) => String(b.date).localeCompare(String(a.date)));
        if (query.limitCount) {
          rows = rows.slice(0, query.limitCount);
        }

        if (query.action === 'select') {
          return { data: query.wantSingle ? rows[0] ?? null : rows, error: null };
        }

        if (query.action === 'update') {
          const updated = [];
          state.entries = state.entries.map((row) => {
            if (!matches(row, query.filters)) {
              return row;
            }
            const next = { ...row, ...query.payload };
            updated.push(next);
            return next;
          });
          return { data: query.wantSingle ? updated[0] ?? null : updated, error: null };
        }

        if (query.action === 'delete') {
          const remaining = [];
          const deleted = [];
          for (const row of state.entries) {
            if (matches(row, query.filters)) {
              deleted.push(row);
            } else {
              remaining.push(row);
            }
          }
          state.entries = remaining;
          return { data: query.wantSingle ? deleted[0] ?? null : deleted, error: null };
        }

        return { data: null, error: { message: 'unsupported' } };
      }

      return builder;
    },
    _state: state,
  };
}

function createMockOpenAI(content) {
  return {
    chat: {
      completions: {
        async create() {
          return {
            choices: [{ message: { content } }],
          };
        },
      },
    },
  };
}

module.exports = { createMemorySupabase, createMockOpenAI };
