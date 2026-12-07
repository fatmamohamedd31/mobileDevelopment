/* The pop-up sheets opened from the Account list on the Profile screen:
   Edit profile (a real form), Language and Privacy & data (a real delete button).
   A Modal draws a layer on top of the screen; "visible" decides if it is shown. */
import { useEffect, useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, colors } from './salmaUi';
import { successFeedback, warningFeedback } from '../../../services/hapticsService';

const { ink, muted, green, pale } = colors;

export type SheetKind = 'profile' | 'language' | 'privacy';

type Props = {
  kind: SheetKind | null; // null = nothing is open
  onClose: () => void;
  who: { name: string; email: string };
  visitCount: number;
  favouriteCount: number;
  onSave: (name: string, email: string) => Promise<string | null>; // returns an error message, or null when saved
  onDelete: () => Promise<string>; // returns a message to show
};

const TITLE: Record<SheetKind, string> = {
  profile: 'Edit profile',
  language: 'Language',
  privacy: 'Privacy & data',
};

export function AccountSheet({ kind, onClose, who, visitCount, favouriteCount, onSave, onDelete }: Props) {
  // The form fields start with the current profile every time the sheet opens.
  const [name, setName] = useState(who.name);
  const [email, setEmail] = useState(who.email);
  const [message, setMessage] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  // useEffect runs when the sheet opens or closes: it resets the fields and the message.
  useEffect(() => {
    setName(who.name);
    setEmail(who.email);
    setMessage(null);
    setBusy(false);
  }, [kind, who.name, who.email]);

  const save = async () => {
    setBusy(true);
    const error = await onSave(name, email);
    setBusy(false);
    if (error) {
      warningFeedback();
      setMessage(error);
    } else {
      successFeedback();
      onClose();
    }
  };

  const confirmDelete = () =>
    Alert.alert('Delete my data', 'This deletes your visits and favourites from this phone and from the cloud. This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          warningFeedback();
          setBusy(true);
          setMessage(await onDelete());
          setBusy(false);
        },
      },
    ]);

  return (
    <Modal visible={kind !== null} transparent animationType="slide" onRequestClose={onClose}>
      <View style={s.overlay}>
        <View style={s.sheet}>
          <View style={s.top}>
            <Text accessibilityRole="header" style={s.title}>{kind ? TITLE[kind] : ''}</Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close" hitSlop={12}>
              <Text style={s.close}>Close</Text>
            </Pressable>
          </View>

          {kind === 'profile' && (
            <View>
              <Text style={s.label}>Name</Text>
              <TextInput value={name} onChangeText={setName} style={s.input} maxLength={40} autoCapitalize="words" accessibilityLabel="Name" />
              <Text style={s.label}>Email</Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                style={s.input}
                maxLength={80}
                autoCapitalize="none"
                keyboardType="email-address"
                accessibilityLabel="Email"
              />
              {message && <Text style={s.error}>{message}</Text>}
              <View style={{ marginTop: 16 }}>
                <Button label={busy ? 'Saving…' : 'Save'} icon="checkmark-circle-outline" onPress={save} disabled={busy} />
              </View>
            </View>
          )}

          {kind === 'language' && (
            <View>
              <View style={s.row}>
                <Text style={s.value}>English</Text>
                <Text style={[s.small, { color: green, fontWeight: '700' }]}>Selected</Text>
              </View>
              <View style={[s.row, { opacity: 0.5 }]}>
                <Text style={s.value}>العربية (Arabic)</Text>
                <Text style={s.small}>Coming soon</Text>
              </View>
              <Text style={[s.small, { marginTop: 12 }]}>All of QueueLess is in English in this phase. More languages are planned.</Text>
            </View>
          )}

          {kind === 'privacy' && (
            <View>
              <Text style={s.body}>What QueueLess keeps about you:</Text>
              <View style={s.box}>
                <Text style={s.value}>{visitCount} visits in your history</Text>
                <Text style={s.value}>{favouriteCount} favourite branches</Text>
                <Text style={s.value}>Your name and email on this phone</Text>
              </View>
              <Text style={s.small}>
                They are saved on this phone and backed up to your private cloud account. Other people only see the queue reports you choose to
                share, never your visits.
              </Text>
              {message && <Text style={[s.small, { marginTop: 12, color: green, fontWeight: '700' }]}>{message}</Text>}
              <View style={{ marginTop: 16 }}>
                <Button label="Delete my data" icon="trash-outline" variant="danger" onPress={confirmDelete} disabled={busy} />
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const s = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.35)' },
  sheet: { backgroundColor: '#FFFFFF', borderTopLeftRadius: 22, borderTopRightRadius: 22, padding: 22, paddingBottom: 34 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 },
  title: { color: ink, fontSize: 17, fontWeight: '700' },
  close: { color: green, fontSize: 13, fontWeight: '700' },
  label: { color: ink, fontSize: 12, fontWeight: '700', marginTop: 10, marginBottom: 6 },
  input: { borderWidth: 1, borderColor: colors.line, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 11, color: ink, fontSize: 14, backgroundColor: '#FFFFFF' },
  error: { color: colors.errorText, fontSize: 12, marginTop: 10 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F0F2ED' },
  value: { color: ink, fontSize: 13, fontWeight: '600' },
  body: { color: ink, fontSize: 13, lineHeight: 19 },
  small: { color: muted, fontSize: 11, lineHeight: 16 },
  box: { backgroundColor: pale, borderRadius: 14, padding: 14, marginVertical: 12, gap: 6 },
});
