import './style.css';
import { bindTweetInteractions } from './controllers/tweetInteractions.js';
import { renderApp } from './router.js';

bindTweetInteractions();

window.addEventListener('hashchange', renderApp);

renderApp();
