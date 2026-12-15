export function showWelcome({ dialog, continueButton, dismissButton, errorMessage, storageKey, getStorage }) {
  // The welcome preference is independent of saved map filters and position.
  const preferenceKey = storageKey + ":welcome-dismissed";
  function storageError(error) {
    console.error(error);
    errorMessage.textContent = "This browser cannot save your welcome preference. You can continue, but this message may appear again next time.";
    errorMessage.hidden = false;
  }
  continueButton.onclick = () => dialog.close();
  dismissButton.onclick = () => {
    try {
      getStorage().setItem(preferenceKey, "true");
    } catch (error) {
      storageError(error);
      return;
    }
    dialog.close();
  };
  try {
    if (getStorage().getItem(preferenceKey) === "true") return Promise.resolve();
  } catch (error) {
    storageError(error);
  }
  // Resolve on any close, including Escape, so startup can safely continue.
  const closed = new Promise(resolve => dialog.addEventListener("close", resolve, { once: true }));
  dialog.showModal();
  return closed;
}
