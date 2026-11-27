// Firebase Configuration untuk Hanako Kopi
const firebaseConfig = {
  apiKey: "AIzaSyC9CfQszpx2Xvhflb00tuwqT-jcWMR4XqA",
  authDomain: "hanako-kopi.firebaseapp.com",
  projectId: "hanako-kopi",
  storageBucket: "hanako-kopi.firebasestorage.app",
  messagingSenderId: "44496388",
  appId: "1:44496388:web:ff120ffb485722d2abe751",
  measurementId: "G-X9Z2WDVFBP"
};

// Initialize Firebase
if (typeof firebase !== 'undefined') {
  if (!firebase.apps.length) {
    firebase.initializeApp(firebaseConfig);
  }
}

const auth = typeof firebase !== 'undefined' ? firebase.auth() : null;
const db = typeof firebase !== 'undefined' ? firebase.firestore() : null;

// Enable offline persistence for Firestore if supported
if (db) {
  db.enablePersistence({ synchronizeTabs: true }).catch((err) => {
    if (err.code === 'failed-precondition') {
      // Multiple tabs open, persistence can only be enabled in one tab at a time.
    } else if (err.code === 'unimplemented') {
      // The current browser does not support all of the features required to enable persistence
    }
  });
}
