// Spec 008 T030: Android's back gesture or button. The handler returns true when it handled the
// back action (a question closed, a slide or step moved back); false lets Android leave the app.
import { BackHandler } from 'react-native';

export function onBack(handler: () => boolean): () => void {
  const sub = BackHandler.addEventListener('hardwareBackPress', handler);
  return () => sub.remove();
}
