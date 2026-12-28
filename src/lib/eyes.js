// The only place that takes a picture of the screen. It needs a running task
// that the user has allowed. The picture goes to the model on this PC and is
// never written to a file.
const { desktopCapturer } = require('electron');

async function picture(task, display) {
  if (!task || !task.alive) throw new Error('no task');
  const size = { width: Math.round(display.size.width * display.scaleFactor), height: Math.round(display.size.height * display.scaleFactor) };
  const all = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: size });
  const one = all.find((x) => x.display_id === String(display.id)) || all[0];
  if (!one || one.thumbnail.isEmpty()) throw new Error('no picture');
  return one.thumbnail;
}
module.exports = { picture };
