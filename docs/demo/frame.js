// Runs first inside each window: connects the real interface to the demo PC.
window.pet = parent.bridge(document.currentScript.dataset.kind, window);
