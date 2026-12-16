// Gönderi kartlarındaki etkileşimler (ana sayfa, profil ve detay sayfasında ortak).
// app üzerine bir kez üç dinleyici bağlanır (event delegation); işi tweets/ altındaki işleyiciler yapar.
import { app } from '../utils/dom.js';
import { focusComposer } from './tweets/composerShortcut.js';
import { openTweetDetail } from './tweets/tweetNavigation.js';
import { handleDelete } from './tweets/deleteTweet.js';
import { handleShare } from './tweets/shareTweet.js';
import { handleLike } from './tweets/likeTweet.js';
import { handleReplyToggle, handleReplyInput, handleReplySubmit } from './tweets/replies.js';

// data-action değeri → işleyici. Her işleyici { button, card, event } alır.
const actionHandlers = {
  delete: handleDelete,
  share: handleShare,
  like: handleLike,
  reply: handleReplyToggle
};

async function handleClick(event) {
  const target = event.target;

  if (!(target instanceof Element)) return;

  // "Gönderi Oluştur" kısayolu: her sayfada çalışır.
  if (target.closest('.post-button')) {
    focusComposer();
    return;
  }

  if (openTweetDetail(target)) return;

  const button = target.closest('button[data-action]');
  const card = button?.closest('.tweet-card');
  const handler = actionHandlers[button?.dataset.action];

  if (!card || !handler) return;

  await handler({ button, card, event });
}

// Yanıt karakter sayacı
function handleInput(event) {
  const target = event.target;

  if (!(target instanceof Element)) return;

  const textarea = target.closest('.reply-composer textarea');

  if (textarea) handleReplyInput(textarea);
}

// Yanıt gönderme
async function handleSubmit(event) {
  const target = event.target;

  if (!(target instanceof HTMLFormElement)) return;

  const form = target.closest('.reply-composer');

  if (!form) return;

  event.preventDefault();

  await handleReplySubmit(form);
}

export function bindTweetInteractions() {
  if (!app) return;

  app.addEventListener('click', handleClick);
  app.addEventListener('input', handleInput);
  app.addEventListener('submit', handleSubmit);
}
