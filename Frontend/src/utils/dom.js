export const app = document.querySelector('#app');

// Backend karakterleri "rune" olarak sayar; emoji tek karakterdir.
export const countCharacters = (text) => [...text].length;

// Hata mesajlarını ekranda gösterir.
export function showMessage(elementId, message) {
  const element = document.getElementById(elementId);

  if (element) {
    element.textContent = message;
  }
}
