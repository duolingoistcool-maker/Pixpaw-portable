const { contextBridge, ipcRenderer } = require('electron');

const CALLS = ['state', 'save', 'hardware', 'models', 'voices', 'sample', 'voice-get', 'voice-remove', 'say', 'finish', 'done', 'chat', 'hear', 'answer', 'picture', 'commands', 'mic-privacy', 'accept', 'open-data', 'uninstall-info', 'uninstall'];
const SIGNALS = ['hit', 'drag', 'stop', 'menu', 'open-settings', 'typing', 'touch'];
const EVENTS = ['state', 'job', 'voice-progress', 'reply', 'talk-key', 'hush', 'confirm', 'trick', 'feel', 'cursor', 'tab'];

contextBridge.exposeInMainWorld('pet', {
  call: (name, ...args) => (CALLS.includes(name) ? ipcRenderer.invoke(name, ...args) : Promise.reject(new Error(name))),
  signal: (name, ...args) => { if (SIGNALS.includes(name)) ipcRenderer.send(name, ...args); },
  on: (name, fn) => { if (EVENTS.includes(name)) ipcRenderer.on(name, (_e, ...args) => fn(...args)); },
});
