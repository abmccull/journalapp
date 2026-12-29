import {
  View,
  Text,
  StyleSheet,
  FlatList,
  ActivityIndicator,
  Button,
  Image,
  Alert,
  ListRenderItem,
} from 'react-native';
import { useCallback, useEffect, useState } from 'react';
import { useSession } from '../../context/SessionProvider';
import { useRouter } from 'expo-router';
import { getSupabase } from '../../lib/supabase';
import {
  buildEntriesUrl,
  formatEntryDate,
  getApiBaseUrl,
  getEntryDisplayText,
  parseApiError,
} from '../../lib/journal';

interface Entry {
  id: string | number;
  date: string;
  raw_text: string;
  polished_html?: string;
  photoUrl?: string;
  photos?: { storage_path: string }[];
}

interface EntryCardProps {
  entry: Entry;
  polishing: boolean;
  onPolish: (entryId: string | number) => void;
  onDelete: (entryId: string | number) => void;
}

const EntryCard: React.FC<EntryCardProps> = ({ entry, polishing, onPolish, onDelete }) => {
  const handlePolish = useCallback(() => {
    onPolish(entry.id);
  }, [entry.id, onPolish]);

  const handleDelete = useCallback(() => {
    onDelete(entry.id);
  }, [entry.id, onDelete]);

  return (
    <View style={styles.entryContainer}>
      <Text style={styles.entryDate}>{formatEntryDate(entry.date)}</Text>
      <Text>{getEntryDisplayText(entry)}</Text>
      <View style={styles.entryActions}>
        {!entry.polished_html && (
          <Button
            title={polishing ? 'Polishing...' : 'Polish'}
            onPress={handlePolish}
            disabled={polishing}
            accessibilityLabel={polishing ? 'Polishing entry' : 'Polish entry'}
          />
        )}
        <View style={styles.actionSpacer} />
        <Button title="Delete" color="red" onPress={handleDelete} accessibilityLabel="Delete entry" />
      </View>
      {entry.photoUrl ? (
        <Image
          source={{ uri: entry.photoUrl }}
          style={styles.entryImage}
          accessibilityLabel="Entry photo"
        />
      ) : null}
    </View>
  );
};

const HomeScreen: React.FC = () => {
  const router = useRouter();
  const { session, loading: sessionLoading } = useSession() ?? { session: null, loading: true };
  const [entries, setEntries] = useState<Entry[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [loadingMore, setLoadingMore] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [polishing, setPolishing] = useState<string | number | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const attachPhotoUrls = useCallback(async (items: Entry[]): Promise<Entry[]> => {
    const supabase = getSupabase();
    return Promise.all(
      items.map(async (entry) => {
        const storagePath = entry.photos?.[0]?.storage_path;
        if (!storagePath) {
          return entry;
        }
        const { data, error } = await supabase.storage
          .from('entry_photos')
          .createSignedUrl(storagePath, 60 * 60);
        if (error || !data?.signedUrl) {
          return entry;
        }
        return { ...entry, photoUrl: data.signedUrl };
      })
    );
  }, []);

  const fetchEntries = useCallback(
    async (cursorParam: string | null = null, append: boolean = false) => {
      if (!session) return;

      const url = buildEntriesUrl(getApiBaseUrl(), { limit: 20, cursor: cursorParam });

      if (append) setLoadingMore(true);
      else setLoading(true);

      try {
        const res = await fetch(url, {
          headers: { Authorization: `Bearer ${session.access_token}` },
        });
        const json = await res.json();

        if (res.ok) {
          const items = await attachPhotoUrls(json.entries ?? []);
          setEntries((prev) => (append ? [...prev, ...items] : items));
          setNextCursor(json.nextCursor ?? null);
          setErrorMessage(null);
        } else {
          setErrorMessage(parseApiError(json, 'Failed to fetch entries.'));
        }
      } catch {
        setErrorMessage('Unable to reach the journal API. Check EXPO_PUBLIC_API_URL and try again.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [attachPhotoUrls, session]
  );

  useEffect(() => {
    if (sessionLoading) return;

    if (session) {
      fetchEntries();
    } else {
      router.replace('/auth');
    }
  }, [session, sessionLoading, fetchEntries, router]);

  const handlePolish = useCallback(
    async (entryId: string | number) => {
      if (!session) return;

      setPolishing(entryId);
      try {
        const response = await fetch(`${getApiBaseUrl()}/api/entries/${entryId}/polish`, {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${session.access_token}`,
          },
        });
        const updatedEntry = await response.json();
        if (response.ok) {
          setEntries((currentEntries) =>
            currentEntries.map((entry) => (entry.id === entryId ? { ...entry, ...updatedEntry } : entry))
          );
        } else {
          Alert.alert('Polish failed', parseApiError(updatedEntry, 'Unable to polish this entry.'));
        }
      } catch {
        Alert.alert('Polish failed', 'Unable to reach the journal API.');
      } finally {
        setPolishing(null);
      }
    },
    [session]
  );

  const handleDelete = useCallback(
    (entryId: string | number) => {
      if (!session) return;

      Alert.alert('Delete Entry', 'Are you sure you want to delete this entry?', [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              const res = await fetch(`${getApiBaseUrl()}/api/entries/${entryId}`, {
                method: 'DELETE',
                headers: { Authorization: `Bearer ${session.access_token}` },
              });
              if (res.ok) {
                setEntries((prev) => prev.filter((entry) => entry.id !== entryId));
              } else {
                const payload = await res.json();
                Alert.alert('Delete failed', parseApiError(payload, 'Unable to delete this entry.'));
              }
            } catch {
              Alert.alert('Delete failed', 'Unable to reach the journal API.');
            }
          },
        },
      ]);
    },
    [session]
  );

  const handleLoadMore = useCallback(() => {
    if (nextCursor && !loadingMore) {
      fetchEntries(nextCursor, true);
    }
  }, [fetchEntries, loadingMore, nextCursor]);

  const handleNewEntry = useCallback(() => {
    router.push('/new-entry');
  }, [router]);

  const renderItem = useCallback<ListRenderItem<Entry>>(
    ({ item }) => (
      <EntryCard
        entry={item}
        polishing={polishing === item.id}
        onPolish={handlePolish}
        onDelete={handleDelete}
      />
    ),
    [handleDelete, handlePolish, polishing]
  );

  const keyExtractor = useCallback((item: Entry) => item.id.toString(), []);

  if (sessionLoading || loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator size="large" accessibilityLabel="Loading journal entries" />
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        Your Journal Entries
      </Text>
      <Button title="New Entry" onPress={handleNewEntry} accessibilityLabel="Create a new journal entry" />
      {errorMessage ? (
        <Text style={styles.error} accessibilityLiveRegion="polite">
          {errorMessage}
        </Text>
      ) : null}
      <FlatList
        style={styles.list}
        onEndReached={handleLoadMore}
        onEndReachedThreshold={0.5}
        ListFooterComponent={loadingMore ? <ActivityIndicator style={styles.footerSpinner} /> : null}
        data={entries}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListEmptyComponent={<Text>No entries found. Start writing!</Text>}
      />
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 10,
  },
  centered: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  error: {
    color: '#b00020',
    marginVertical: 12,
    textAlign: 'center',
  },
  list: {
    flex: 1,
    width: '100%',
    marginTop: 12,
  },
  footerSpinner: {
    margin: 16,
  },
  entryContainer: {
    padding: 15,
    borderBottomWidth: 1,
    borderBottomColor: '#ccc',
    width: '100%',
  },
  entryDate: {
    fontWeight: 'bold',
    marginBottom: 5,
  },
  entryActions: {
    flexDirection: 'row',
    marginTop: 8,
  },
  actionSpacer: {
    width: 8,
  },
  entryImage: {
    width: '100%',
    height: 200,
    resizeMode: 'cover',
    marginTop: 10,
    borderRadius: 8,
  },
});

export default HomeScreen;
