"use client";

import { submitTrainerApplication } from "@/app/actions";
import { LANGUAGES } from "@/lib/site";
import { Choices, MultiChoices, TextArea, TextField } from "./Fields";
import { Wizard, type StepDef } from "./Wizard";

const EXPERIENCE = ["Less than 2 years", "2–5 years", "5–10 years", "10+ years"];
const FORMATS = ["On-site", "Live online", "Hybrid", "Recorded / e-learning"];
const INTEREST = ["Corporate training assignments", "Public workshops", "Course creation for the platform", "Coaching & mentoring", "Long-term partnership"];

/** "Become a trainer" application: expertise, delivery and profile, then contact details. */
export function TrainerApplicationForm() {
  const steps: StepDef[] = [
    {
      title: "Your expertise",
      subtitle: "What you train, and for how long.",
      fields: ["expertise", "experience", "industries"],
      required: ["expertise", "experience"],
      render: ({ values, set, errors }) => (
        <>
          <TextField
            label="Areas of expertise"
            name="expertise"
            required
            value={values.expertise}
            onChange={(v) => set("expertise", v)}
            error={errors.expertise}
            hint="e.g. leadership, AML/CFT compliance, Power BI, sales, communication"
          />
          <Choices label="Training experience" name="experience" required value={values.experience} onChange={(v) => set("experience", v)} error={errors.experience} options={EXPERIENCE.map((e) => ({ value: e, label: e }))} />
          <TextField label="Industries you have trained in" name="industries" value={values.industries} onChange={(v) => set("industries", v)} error={errors.industries} hint="e.g. banking, telecom, pharma, public sector" />
        </>
      ),
    },
    {
      title: "How you deliver",
      subtitle: "Formats, languages and the opportunities you want.",
      fields: ["formats", "languages", "interest", "linkedin"],
      required: [],
      render: ({ values, set, errors }) => (
        <>
          <MultiChoices label="Delivery formats" name="formats" value={values.formats} onChange={(v) => set("formats", v)} options={FORMATS.map((f) => ({ value: f, label: f }))} />
          <MultiChoices label="Languages" name="languages" value={values.languages} onChange={(v) => set("languages", v)} options={LANGUAGES.map((l) => ({ value: l, label: l }))} />
          <MultiChoices label="I am interested in" name="interest" value={values.interest} onChange={(v) => set("interest", v)} options={INTEREST.map((i) => ({ value: i, label: i }))} />
          <TextField label="LinkedIn or profile link" name="linkedin" type="url" value={values.linkedin} onChange={(v) => set("linkedin", v)} error={errors.linkedin} hint="Helps us review your experience quickly" />
        </>
      ),
    },
    {
      title: "About you",
      subtitle: "We review every application and reply within a few working days.",
      fields: ["contactName", "email", "phone", "city", "message"],
      required: ["contactName", "email", "phone", "city", "message"],
      render: ({ values, set, errors }) => (
        <>
          <div className="grid-2">
            <TextField label="Full name" name="contactName" required value={values.contactName} onChange={(v) => set("contactName", v)} error={errors.contactName} autoComplete="name" />
            <TextField label="E-mail" name="email" type="email" required value={values.email} onChange={(v) => set("email", v)} error={errors.email} autoComplete="email" inputMode="email" />
            <TextField label="Phone / WhatsApp" name="phone" type="tel" required value={values.phone} onChange={(v) => set("phone", v)} error={errors.phone} autoComplete="tel" inputMode="tel" />
            <TextField label="City" name="city" required value={values.city} onChange={(v) => set("city", v)} error={errors.city} autoComplete="address-level2" />
          </div>
          <TextArea
            label="A short introduction"
            name="message"
            required
            rows={5}
            value={values.message}
            onChange={(v) => set("message", v)}
            error={errors.message}
            hint="Your background, notable programmes you have delivered, and certifications you hold."
          />
        </>
      ),
    },
  ];
  return (
    <Wizard
      action={submitTrainerApplication}
      steps={steps}
      initial={{ expertise: "", experience: "", industries: "", formats: "", languages: "", interest: "", linkedin: "", contactName: "", email: "", phone: "", city: "", message: "" }}
      submitLabel="Submit my application"
      successTitle="Application received"
      successBody="Thank you for applying to join the Learning Impact trainer network. Our team will review your profile and contact you within a few working days."
    />
  );
}
