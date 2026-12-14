// Chrome copies this function into the top frame's isolated world. Keep it self-contained.
export function fillPassword(expectedOrigin, password) {
  if (location.origin !== expectedOrigin) return "The site changed. Reopen Domain Key on the intended page.";
  if (!window.isSecureContext) return "Open the HTTPS version of this site to fill its password.";
  const fields = [...document.querySelectorAll('input[type="password" i]')].filter(field => {
    const style = getComputedStyle(field);
    const box = field.getBoundingClientRect();
    return !field.matches(":disabled") && !field.readOnly && !field.closest("[inert], [hidden]")
      && style.visibility === "visible" && box.width > 0 && box.height > 0;
  });
  const field = fields.includes(document.activeElement) ? document.activeElement
    : fields.length === 1 ? fields[0] : null;
  if (!field) {
    return fields.length ? "Several password fields are available. Copy and paste into the one you want."
      : "No editable password field on the main page. Use Copy to paste it yourself.";
  }
  if ((field.maxLength >= 0 && password.length > field.maxLength) || password.length < field.minLength) {
    return "This field needs a different length. Adjust the length and generate again.";
  }
  // The native setter also works with forms that track value changes through an input event.
  const setValue = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set;
  setValue.call(field, password);
  field.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
  field.dispatchEvent(new Event("change", { bubbles: true }));
  return "Password filled.";
}
