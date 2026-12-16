// Profil sayfasındaki takip et / takibi bırak butonu ile
// takipçi ve takip edilen listelerini kurar.
import {
  followUser, unfollowUser, getUserFollowers, getUserFollowing
} from '../../services/profileService.js';
import { showToast } from '../../components/Toast.js';

export function setupFollowActions(container, context) {
  setupFollowButton(container, context);
  setupRelationLists(container, context);
}

function setupFollowButton(container, { username }) {
  const followButton = container.querySelector('#follow-user-button');

  followButton?.addEventListener('click', async () => {
    const isFollowing =
      followButton.dataset.following === 'true';

    followButton.disabled = true;
    followButton.textContent = 'İşlem yapılıyor...';

    try {
      if (isFollowing) {
        await unfollowUser(username);
      } else {
        await followUser(username);
      }

      const newFollowing = !isFollowing;

      followButton.dataset.following = String(newFollowing);
      followButton.classList.toggle('btn-outline', newFollowing);
      followButton.classList.toggle('btn-light', !newFollowing);
      followButton.textContent = newFollowing
        ? 'Takibi Bırak'
        : 'Takip Et';

      const followerCountElement =
        container.querySelector('#profile-follower-count');

      if (followerCountElement) {
        const count = Number(followerCountElement.textContent) || 0;

        followerCountElement.textContent = String(
          Math.max(0, count + (newFollowing ? 1 : -1))
        );
      }

    } catch (error) {
      showToast(error.message, { type: 'error' });

      followButton.textContent = isFollowing
        ? 'Takibi Bırak'
        : 'Takip Et';

    } finally {
      if (followButton.isConnected) {
        followButton.disabled = false;
      }
    }
  });
}

// Takipçi ve takip edilen listeleri
function setupRelationLists(container, { username, currentHash }) {
  const relationsContainer = container.querySelector('#profile-relations');
  const relationButtons = container.querySelectorAll('[data-profile-list]');

  relationButtons.forEach((button) => {
    button.addEventListener('click', async () => {
      if (!relationsContainer) return;

      const listType = button.dataset.profileList;
      const isFollowers = listType === 'followers';

      const title = isFollowers
        ? 'Takipçiler'
        : 'Takip edilenler';

      relationsContainer.hidden = false;
      relationsContainer.replaceChildren();

      const heading = document.createElement('h3');
      heading.textContent = title;

      const status = document.createElement('p');
      status.textContent = 'Liste yükleniyor...';

      relationsContainer.append(heading, status);

      relationButtons.forEach((item) => {
        item.disabled = true;
      });

      try {
        const users = isFollowers
          ? await getUserFollowers(username)
          : await getUserFollowing(username);

        if (!relationsContainer.isConnected ||
          window.location.hash !== currentHash) return;

        relationsContainer.replaceChildren();
        relationsContainer.appendChild(heading);

        if (users.length === 0) {
          const emptyMessage = document.createElement('p');
          emptyMessage.textContent = 'Henüz kullanıcı bulunmuyor.';
          relationsContainer.appendChild(emptyMessage);
          return;
        }

        relationsContainer.appendChild(renderRelationList(users));

      } catch (error) {
        status.textContent = `Liste yüklenemedi: ${error.message}`;

      } finally {
        relationButtons.forEach((item) => {
          item.disabled = false;
        });
      }
    });
  });
}

function renderRelationList(users) {
  const list = document.createElement('ul');
  list.className = 'profile-relation-list';

  users.forEach((user) => {
    const item = document.createElement('li');

    const link = document.createElement('a');

    const cleanUsername = String(user.username || '')
      .trim()
      .replace(/^@/, '');

    link.href = `#profile/${encodeURIComponent(cleanUsername)}`;
    link.textContent =
      `${user.displayName || 'Kullanıcı'} @${cleanUsername}`;

    item.appendChild(link);
    list.appendChild(item);
  });

  return list;
}
