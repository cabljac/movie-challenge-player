import { useState } from 'react';
import { Alert, Modal, Text, TextInput, View } from 'react-native';

import { checkPin } from '../pinGuard';
import { s } from '../styles';
import { Btn } from './ui';

/**
 * Volunteer PIN prompt. Accepts any non-empty entry of `pins`.
 * With a `message` it is an approval prompt, otherwise it opens settings.
 */
export function PinModal({
  visible,
  pins,
  message,
  onOk,
  onCancel,
}: {
  visible: boolean;
  pins: string[];
  message: string | null;
  onOk: () => void;
  onCancel: () => void;
}) {
  const [value, setValue] = useState('');
  const close = () => {
    setValue('');
    onCancel();
  };
  const submit = () => {
    const entered = value;
    setValue('');
    const result = checkPin(entered, pins);
    if (result.kind === 'ok') onOk();
    else if (result.kind === 'wrong') Alert.alert('Wrong PIN');
    else if (result.justLocked) Alert.alert('Too many wrong tries', 'Locked for 60 seconds.');
    else Alert.alert('Too many wrong tries', `Try again in ${result.seconds} seconds.`);
  };
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={close}>
      <View style={s.modalBg}>
        <View style={s.modal}>
          <Text style={s.h2}>Volunteer PIN</Text>
          {message ? <Text style={s.small}>{message}</Text> : null}
          <TextInput
            testID="pin-input"
            accessibilityLabel="Volunteer PIN"
            style={s.input}
            value={value}
            onChangeText={setValue}
            keyboardType="number-pad"
            secureTextEntry
            autoFocus
            disableFullscreenUI
            maxLength={8}
            onSubmitEditing={submit}
          />
          <View style={s.row}>
            <Btn testID="pin-cancel" label="Cancel" onPress={close} />
            <Btn
              testID="pin-submit"
              label={message ? 'Approve' : 'Open'}
              onPress={submit}
              primary
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}
