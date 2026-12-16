// Tweet işleyicilerinde ortak hata bildirimi (kırmızı toast).
import { showToast } from '../../components/Toast.js';

export function showErrorToast(message) {
  showToast(message, { type: 'error' });
}
