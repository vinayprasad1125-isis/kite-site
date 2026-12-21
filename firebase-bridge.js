/**
 * KITE SRM Ramapuram — Firebase Firestore Backend Bridge
 * -----------------------------------------------------
 * Works in two modes automatically:
 *   1. LIVE (Firebase Firestore + Anonymous Auth) once you paste your real
 *      project keys into FIREBASE_CONFIG below.
 *   2. LOCAL DEMO (localStorage fallback) while placeholders are still in place
 *      or if the visitor is offline — zero runtime errors, full interactivity.
 */

// TODO: Replace the placeholder strings below with your Firebase Web App config.
// (Firebase Console -> Project Settings -> General -> Your apps -> SDK setup)
export const FIREBASE_CONFIG = {
  apiKey: 'AIzaSyCZJEP6pUpNbDFHmEJSV6Vtn7-6VWuPzaU',
  authDomain: 'kiteclub-a448a.firebaseapp.com',
  projectId: 'kiteclub-a448a',
  storageBucket: 'kiteclub-a448a.firebasestorage.app',
  messagingSenderId: '246969743447',
  appId: '1:246969743447:web:a89574fc5c8de9c1d70b12',
  measurementId: 'G-5R4KRXX6WL'
};

const FIREBASE_SDK = '11.1.0';

function isConfigReady(cfg) {
  return Boolean(
    cfg &&
    cfg.apiKey &&
    cfg.projectId &&
    !cfg.apiKey.startsWith('YOUR_') &&
    !cfg.projectId.startsWith('YOUR_')
  );
}

const LOCAL_KEYS = {
  posts: 'kite_local_posts_v1',
  likes: 'kite_local_likes_v1',
  tags: 'kite_local_tags_v1',
  board: 'kite_local_leaderboard_v1',
  uid: 'kite_local_uid_v1'
};

const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (_) {
    return fallback;
  }
};

const writeJson = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (_) {}
};

function getLocalUid() {
  let uid = readJson(LOCAL_KEYS.uid, '');
  if (!uid) {
    uid = `local_${Math.random().toString(36).slice(2, 10)}`;
    writeJson(LOCAL_KEYS.uid, uid);
  }
  return uid;
}

const DEFAULT_POSTS = [
  {
    id: 'seed-1',
    author: 'KITE · SRM Ramapuram',
    text: 'all of us together · building Synécheia XP for 2026–27 🚀',
    img: 'https://ik.imagekit.io/9yzb99hnu/gdg-crce/posters/1.png',
    likes: 42,
    createdAt: Date.now() - 1000 * 60 * 60 * 18
  },
  {
    id: 'seed-2',
    author: 'KITE · SRM Ramapuram',
    text: 'council, off the clock — highlights from our latest sprint.',
    img: 'https://ik.imagekit.io/9yzb99hnu/gdg-crce/posters/2.png',
    likes: 29,
    createdAt: Date.now() - 1000 * 60 * 60 * 36
  }
];

const DEFAULT_TAGS = [
  { id: 't1', text: 'SYNÉCHEIA', color: '#fde047', xPct: 14, yPct: 24, createdAt: Date.now() - 90000 },
  { id: 't2', text: 'SRM RMP', color: '#67e8f9', xPct: 58, yPct: 56, createdAt: Date.now() - 60000 },
  { id: 't3', text: 'KITE 26-27', color: '#fb7185', xPct: 28, yPct: 72, createdAt: Date.now() - 30000 }
];

const DEFAULT_BOARD = [
  { uid: 'seed_a', handle: 'Chitti_1THz', secretsCount: 14, bestScore: 420 },
  { uid: 'seed_b', handle: 'LM10_SRM', secretsCount: 10, bestScore: 310 },
  { uid: 'seed_c', handle: 'Stark_RMP', secretsCount: 7, bestScore: 240 }
];

function createLocalBackend() {
  const uid = getLocalUid();
  const postSubs = new Set();
  const tagSubs = new Set();
  const boardSubs = new Set();
  const statusSubs = new Set();

  const getPosts = () => readJson(LOCAL_KEYS.posts, DEFAULT_POSTS);
  const getLikes = () => readJson(LOCAL_KEYS.likes, {});
  const getTags = () => readJson(LOCAL_KEYS.tags, DEFAULT_TAGS);
  const getBoard = () => readJson(LOCAL_KEYS.board, DEFAULT_BOARD);

  const emitPosts = () => {
    const likesMap = getLikes();
    const list = getPosts().map((p) => ({ ...p, likedByMe: Boolean(likesMap[p.id]) }));
    postSubs.forEach((cb) => cb(list));
  };
  const emitTags = () => {
    const list = getTags().slice(0, 40);
    tagSubs.forEach((cb) => cb(list));
  };
  const emitBoard = () => {
    const sorted = [...getBoard()].sort((a, b) => (b.secretsCount - a.secretsCount) || (b.bestScore - a.bestScore));
    boardSubs.forEach((cb) => cb(sorted.slice(0, 25)));
  };

  return {
    mode: 'local',
    ready: true,
    getUid: () => uid,
    onStatus(cb) {
      statusSubs.add(cb);
      cb('local');
      return () => statusSubs.delete(cb);
    },
    subscribePosts(cb) {
      postSubs.add(cb);
      emitPosts();
      return () => postSubs.delete(cb);
    },
    async addPost(author, text) {
      const cleanAuthor = String(author || 'Guest Visitor').trim().slice(0, 32) || 'Guest Visitor';
      const cleanText = String(text || '').trim().slice(0, 140);
      if (!cleanText) return;
      const next = [
        { id: `local_${Date.now()}`, author: cleanAuthor, text: cleanText, img: '', likes: 0, uid, createdAt: Date.now() },
        ...getPosts()
      ].slice(0, 60);
      writeJson(LOCAL_KEYS.posts, next);
      emitPosts();
    },
    async toggleLike(postId) {
      const posts = getPosts();
      const likes = getLikes();
      const already = Boolean(likes[postId]);
      if (already) delete likes[postId];
      else likes[postId] = true;
      writeJson(LOCAL_KEYS.likes, likes);
      const updated = posts.map((p) =>
        p.id === postId ? { ...p, likes: Math.max(0, (p.likes || 0) + (already ? -1 : 1)) } : p
      );
      writeJson(LOCAL_KEYS.posts, updated);
      emitPosts();
    },
    subscribeTags(cb) {
      tagSubs.add(cb);
      emitTags();
      return () => tagSubs.delete(cb);
    },
    async addTag(text, color, xPct, yPct) {
      const cleanText = String(text || '').trim().slice(0, 16);
      const cleanColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#fde047';
      if (!cleanText) return;
      const x = Math.max(0, Math.min(100, Number(xPct) || 50));
      const y = Math.max(0, Math.min(100, Number(yPct) || 50));
      const next = [
        { id: `tag_${Date.now()}`, text: cleanText, color: cleanColor, xPct: x, yPct: y, uid, createdAt: Date.now() },
        ...getTags()
      ].slice(0, 40);
      writeJson(LOCAL_KEYS.tags, next);
      emitTags();
    },
    subscribeLeaderboard(cb) {
      boardSubs.add(cb);
      emitBoard();
      return () => boardSubs.delete(cb);
    },
    async submitScore(handle, secretsCount = 0, bestScore = 0) {
      const cleanHandle = String(handle || '').trim().slice(0, 18);
      if (!cleanHandle) throw new Error('Enter a handle first.');
      const secrets = Math.max(0, Math.min(23, Math.floor(Number(secretsCount) || 0)));
      const score = Math.max(0, Math.min(999999, Math.floor(Number(bestScore) || 0)));
      const board = getBoard().filter((row) => row.uid !== uid);
      board.push({ uid, handle: cleanHandle, secretsCount: secrets, bestScore: score, updatedAt: Date.now() });
      writeJson(LOCAL_KEYS.board, board);
      emitBoard();
    }
  };
}

async function createFirebaseBackend(cfg) {
  const [appMod, authMod, fsMod] = await Promise.all([
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK}/firebase-app.js`),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK}/firebase-auth.js`),
    import(`https://www.gstatic.com/firebasejs/${FIREBASE_SDK}/firebase-firestore.js`)
  ]);

  const app = appMod.initializeApp(cfg);
  const auth = authMod.getAuth(app);
  const db = fsMod.getFirestore(app);

  // Ensure silent anonymous session so rules can validate request.auth.uid
  let user = auth.currentUser;
  if (!user) {
    const cred = await authMod.signInAnonymously(auth);
    user = cred.user;
  }
  const ensureUid = async () => {
    if (auth.currentUser) return auth.currentUser.uid;
    const cred = await authMod.signInAnonymously(auth);
    return cred.user.uid;
  };

  const myLikes = new Set();
  const statusSubs = new Set();

  return {
    mode: 'firebase',
    ready: true,
    getUid: () => auth.currentUser?.uid || user?.uid || '',
    onStatus(cb) {
      statusSubs.add(cb);
      cb('firebase');
      return () => statusSubs.delete(cb);
    },
    subscribePosts(cb) {
      const q = fsMod.query(
        fsMod.collection(db, 'kitebook_posts'),
        fsMod.orderBy('createdAt', 'desc'),
        fsMod.limit(40)
      );
      return fsMod.onSnapshot(q, async (snap) => {
        const uid = auth.currentUser?.uid || '';
        const list = snap.docs.map((d) => ({
          id: d.id,
          ...d.data(),
          likedByMe: myLikes.has(d.id)
        }));
        cb(list);
        // Hydrate likedByMe flags once per user without blocking first paint
        if (uid) {
          let changed = false;
          await Promise.all(
            list.map(async (p) => {
              if (myLikes.has(p.id)) return;
              const likeSnap = await fsMod.getDoc(fsMod.doc(db, 'kitebook_posts', p.id, 'likes', uid));
              if (likeSnap.exists()) {
                myLikes.add(p.id);
                changed = true;
              }
            })
          );
          if (changed) {
            cb(list.map((p) => ({ ...p, likedByMe: myLikes.has(p.id) })));
          }
        }
      });
    },
    async addPost(author, text) {
      const uid = await ensureUid();
      const cleanAuthor = String(author || 'Guest Visitor').trim().slice(0, 32) || 'Guest Visitor';
      const cleanText = String(text || '').trim().slice(0, 140);
      if (!cleanText) return;
      await fsMod.addDoc(fsMod.collection(db, 'kitebook_posts'), {
        author: cleanAuthor,
        text: cleanText,
        img: '',
        likes: 0,
        uid,
        createdAt: fsMod.serverTimestamp()
      });
    },
    async toggleLike(postId) {
      const uid = await ensureUid();
      const postRef = fsMod.doc(db, 'kitebook_posts', postId);
      const likeRef = fsMod.doc(db, 'kitebook_posts', postId, 'likes', uid);
      await fsMod.runTransaction(db, async (tx) => {
        const [postSnap, likeSnap] = await Promise.all([tx.get(postRef), tx.get(likeRef)]);
        if (!postSnap.exists()) return;
        const curLikes = Number(postSnap.data().likes) || 0;
        if (likeSnap.exists()) {
          tx.delete(likeRef);
          tx.update(postRef, { likes: Math.max(0, curLikes - 1) });
          myLikes.delete(postId);
        } else {
          tx.set(likeRef, { createdAt: fsMod.serverTimestamp() });
          tx.update(postRef, { likes: curLikes + 1 });
          myLikes.add(postId);
        }
      });
    },
    subscribeTags(cb) {
      const q = fsMod.query(
        fsMod.collection(db, 'alley_tags'),
        fsMod.orderBy('createdAt', 'desc'),
        fsMod.limit(40)
      );
      return fsMod.onSnapshot(q, (snap) => {
        cb(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      });
    },
    async addTag(text, color, xPct, yPct) {
      const uid = await ensureUid();
      const cleanText = String(text || '').trim().slice(0, 16);
      const cleanColor = /^#[0-9a-fA-F]{6}$/.test(color) ? color : '#fde047';
      if (!cleanText) return;
      const x = Math.max(0, Math.min(100, Number(xPct) || 50));
      const y = Math.max(0, Math.min(100, Number(yPct) || 50));
      await fsMod.addDoc(fsMod.collection(db, 'alley_tags'), {
        text: cleanText,
        color: cleanColor,
        xPct: x,
        yPct: y,
        uid,
        createdAt: fsMod.serverTimestamp()
      });
    },
    subscribeLeaderboard(cb) {
      const q = fsMod.query(
        fsMod.collection(db, 'leaderboard'),
        fsMod.orderBy('secretsCount', 'desc'),
        fsMod.orderBy('bestScore', 'desc'),
        fsMod.limit(25)
      );
      return fsMod.onSnapshot(q, (snap) => {
        cb(snap.docs.map((d) => ({ uid: d.id, ...d.data() })));
      });
    },
    async submitScore(handle, secretsCount = 0, bestScore = 0) {
      const uid = await ensureUid();
      const cleanHandle = String(handle || '').trim().slice(0, 18);
      if (!cleanHandle) throw new Error('Enter a handle first.');
      const secrets = Math.max(0, Math.min(23, Math.floor(Number(secretsCount) || 0)));
      const score = Math.max(0, Math.min(999999, Math.floor(Number(bestScore) || 0)));
      await fsMod.setDoc(fsMod.doc(db, 'leaderboard', uid), {
        handle: cleanHandle,
        secretsCount: secrets,
        bestScore: score,
        updatedAt: fsMod.serverTimestamp()
      });
    }
  };
}

// Start synchronously with Local Demo backend so UI renders immediately with zero flicker,
// then upgrade seamlessly to live Firebase if valid keys are configured.
let activeBackend = createLocalBackend();
const readyCallbacks = [];

window.kiteBackend = {
  get mode() { return activeBackend.mode; },
  get ready() { return activeBackend.ready; },
  getUid: () => activeBackend.getUid(),
  onReady(cb) {
    cb(activeBackend);
    readyCallbacks.push(cb);
  },
  onStatus: (cb) => activeBackend.onStatus(cb),
  subscribePosts: (cb) => activeBackend.subscribePosts(cb),
  addPost: (author, text) => activeBackend.addPost(author, text),
  toggleLike: (postId) => activeBackend.toggleLike(postId),
  subscribeTags: (cb) => activeBackend.subscribeTags(cb),
  addTag: (text, color, xPct, yPct) => activeBackend.addTag(text, color, xPct, yPct),
  subscribeLeaderboard: (cb) => activeBackend.subscribeLeaderboard(cb),
  submitScore: (handle, secretsCount, bestScore) => activeBackend.submitScore(handle, secretsCount, bestScore)
};

if (isConfigReady(FIREBASE_CONFIG)) {
  createFirebaseBackend(FIREBASE_CONFIG)
    .then((fb) => {
      activeBackend = fb;
      readyCallbacks.forEach((cb) => cb(fb));
      window.dispatchEvent(new CustomEvent('kite-backend-ready', { detail: { mode: 'firebase' } }));
    })
    .catch((err) => {
      console.warn('[KITE Backend] Firebase unavailable, staying in local mode:', err);
    });
}
