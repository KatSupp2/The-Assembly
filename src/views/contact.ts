import { type FieldErrors, hasErrors, validateEmail } from "../../shared/validation.js";
import { ROUTE, type View } from "../router.js";
import { getCurrentUser } from "../state/store.js";
import { formValues } from "../ui/dom.js";
import { busy, clearErrorsOnInput, field, setFieldErrors } from "../ui/form.js";

export const contactView: View = {
  title: "Contact",
  public: true,
  render(root) {
    const user = getCurrentUser();

    root.innerHTML = `
      <div class="help">
        <span class="eyebrow">Support</span>
        <h1 class="page-title" tabindex="-1">Contact us</h1>

        <div class="grid-2">
          <section class="panel">
            <h2 class="panel__title">Send a message</h2>
            <form id="contact-form" novalidate>
              <div class="field-row">
                ${field({ form: "contact", name: "name", label: "Your name", autocomplete: "name" })}
                ${field({ form: "contact", name: "email", label: "Email", type: "email", autocomplete: "email", value: user?.email ?? "" })}
              </div>
              ${field({ form: "contact", name: "booking", label: "Booking ID (optional)", placeholder: "BK-0001" })}
              <div class="field">
                <label class="field__label" for="contact-message">Message</label>
                <textarea class="field__input field__textarea" id="contact-message" name="message" rows="6" aria-describedby="contact-message-error"></textarea>
                <p class="field__error" id="contact-message-error" data-field-error="message" hidden></p>
              </div>
              <button class="btn btn--primary" type="submit">Send message</button>
            </form>
          </section>

          <aside class="panel panel--soft">
            <h2 class="panel__title">Before you write</h2>
            <p>Most questions are answered on our <a href="#${ROUTE.help}">Help</a> and <a href="#${ROUTE.policies}">Policies</a> pages.</p>
            <dl class="kv">
              <dt>Response time</dt><dd>Within 1 business day</dd>
              <dt>Hours</dt><dd>Mon-Sat, 10:00 AM-7:00 PM</dd>
              <dt>Box office</dt><dd>Opens 2 hours before the concert</dd>
            </dl>
          </aside>
        </div>
      </div>
    `;

    const form = root.querySelector<HTMLFormElement>("#contact-form")!;
    clearErrorsOnInput(form);
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const v = formValues(form);
      const errors: FieldErrors = {};
      if (v.name.trim().length < 2) errors.name = "Enter your name.";
      const emailError = validateEmail(v.email);
      if (emailError) errors.email = emailError;
      if (v.message.trim().length < 10) errors.message = "Tell us a bit more (at least 10 characters).";
      setFieldErrors(form, errors);
      if (hasErrors(errors)) return;

      const restore = busy(form.querySelector("button[type=submit]")!, "Sending…");
      await new Promise((r) => window.setTimeout(r, 400));
      restore();
      const sent = document.createElement("div");
      sent.className = "form-sent";
      sent.setAttribute("role", "status");
      sent.innerHTML = `<h3>Message sent</h3><p class="muted"></p>`;
      sent.querySelector("p")!.textContent = `Thanks, ${v.name.trim()}. We'll reply to ${v.email.trim()} within 1 business day.`;
      form.replaceWith(sent);
    });
  },
};
