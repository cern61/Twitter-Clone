import './style.css';
import { bindTweetInteractions } from './controllers/tweetInteractions.js';
import { renderApp } from './router.js';
import { startNavBadgePolling } from './components/NavBadges.js';

bindTweetInteractions();
startNavBadgePolling();

window.addEventListener('hashchange', renderApp);

renderApp();
