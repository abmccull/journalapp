import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  Button,
  Image,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Alert,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useSession } from '../context/SessionProvider';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';
import { getSupabase } from '../lib/supabase';
import { getErrorMessage, isNonEmptyEntryText, MAX_ENTRY_LENGTH } from '../lib/journal';

const NewEntryScreen: React.FC = () => {
  const sessionContext = useSession();
  const session = sessionContext?.session;
  const router = useRouter();
  const [text, setText] = useState<string>('');
  const [image, setImage] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const pickImage = async () => {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      Alert.alert('Permission needed', 'Allow photo library access to attach an image.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
    });

    if (!result.canceled) {
      setImage(result.assets[0].uri);
    }
  };

  const handleSave = async () => {
    if (!isNonEmptyEntryText(text) || !session) return;
    setLoading(true);
    const supabase = getSupabase();

    try {
      const today = new Date().toISOString().slice(0, 10);
      const { data: entry, error: entryError } = await supabase
        .from('entries')
        .insert({ raw_text: text.trim(), user_id: session.user.id, date: today })
        .select()
        .single();

      if (entryError) throw entryError;

      if (image) {
        const manipResult = await ImageManipulator.manipulateAsync(
          image,
          [{ resize: { width: 800 } }],
          { compress: 0.7, format: ImageManipulator.SaveFormat.JPEG }
        );

        const response = await fetch(manipResult.uri);
        const blob = await response.blob();
        const fileName = `${Date.now()}.jpg`;
        const filePath = `${session.user.id}/${entry.id}/${fileName}`;

        const { error: uploadError } = await supabase.storage.from('entry_photos').upload(filePath, blob);

        if (uploadError) throw uploadError;

        const { error: photoError } = await supabase
          .from('photos')
          .insert({
            entry_id: Number(entry.id),
            user_id: session.user.id,
            storage_path: filePath,
          });

        if (photoError) throw photoError;
      }

      router.back();
    } catch (error: unknown) {
      console.error('Error saving entry:', getErrorMessage(error, 'Unknown error'));
      Alert.alert('Save failed', 'Failed to save entry. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        New Journal Entry
      </Text>
      <TextInput
        style={styles.input}
        placeholder="What's on your mind?"
        value={text}
        onChangeText={setText}
        multiline
        maxLength={MAX_ENTRY_LENGTH}
        accessibilityLabel="Journal entry text"
      />
      <Button
        title="Pick an image from camera roll"
        onPress={pickImage}
        accessibilityLabel="Pick an image from camera roll"
      />
      {image ? (
        <Image source={{ uri: image }} style={styles.image} accessibilityLabel="Selected journal photo" />
      ) : null}
      <View style={styles.buttonContainer}>
        {loading ? (
          <ActivityIndicator accessibilityLabel="Saving entry" />
        ) : (
          <Button
            title="Save Entry"
            onPress={handleSave}
            disabled={!isNonEmptyEntryText(text)}
            accessibilityLabel="Save entry"
          />
        )}
      </View>
    </ScrollView>
  );
};

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 20,
    backgroundColor: '#fff',
  },
  title: {
    fontSize: 24,
    fontWeight: 'bold',
    marginBottom: 20,
    textAlign: 'center',
  },
  input: {
    borderWidth: 1,
    borderColor: '#ccc',
    padding: 10,
    fontSize: 16,
    minHeight: 150,
    textAlignVertical: 'top',
    marginBottom: 20,
  },
  image: {
    width: '100%',
    height: 200,
    resizeMode: 'contain',
    marginVertical: 20,
  },
  buttonContainer: {
    marginTop: 20,
  },
});

export default NewEntryScreen;
