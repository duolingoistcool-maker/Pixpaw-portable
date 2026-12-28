const { contextBridge, ipcRenderer } = require('electron');

const CALLS = ['state', 'save', 'hardware', 'models', 'voices', 'sample', 'voice-get', 'voice-remove', 'say', 'finish', 'chat', 'hear', 'answer', 'picture', 'commands', 'mic-privacy', 'accept', 'open-data', 'uninstall-info', 'uninstall', 'chats', 'chat-new', 'chat-open', 'chat-remove', 'chats-clear', 'desk', 'desk-add', 'desk-remove', 'update', 'open-page', 'legal', 'task-answer', 'task-model', 'task-model-get'];
const SIGNALS = ['stop', 'stroke', 'loaded', 'hit', 'drag', 'desk-busy', 'desk-focus', 'desk-menu', 'open-view'];
const EVENTS = ['state', 'job', 'voice-progress', 'reply', 'talk-key', 'hush', 'confirm', 'trick', 'feel', 'view', 'chats', 'desk', 'ask', 'walk', 'adopt', 'thinking', 'aim'];

contextBridge.exposeInMainWorld('pet', {
  call: (name, ...args) => (CALLS.includes(name) ? ipcRenderer.invoke(name, ...args) : Promise.reject(new Error(name))),
  signal: (name, ...args) => { if (SIGNALS.includes(name)) ipcRenderer.send(name, ...args); },
  on: (name, fn) => { if (EVENTS.includes(name)) ipcRenderer.on(name, (_e, ...args) => fn(...args)); },
});
