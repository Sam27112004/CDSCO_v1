"use client";

import React, { useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  AlertCircle,
  CheckCircle2,
  Sparkles,
  PenLine,
  Globe,
  Factory,
  Handshake,
  FlaskConical,
  HelpCircle,
  EyeOff,
  Loader2,
} from "lucide-react";
import { useCreateSubmission } from "@/hooks/useSubmissions";
import { useProfiles, useCreateProfile } from "@/hooks/useProfiles";
import {
  DeviceCategory,
  FilingModality,
  RiskClass,
} from "@/types/regulatory";

interface PathwayOption {
  code: string;
  intentTitle: string;
  plainDescription: string;
  pathwayBadge: string;
  authority: string;
  eligibleClasses: RiskClass[];
  isImport: boolean;
  baseSlotsCount: number;
  isAvailable: boolean;
  iconKey: "import" | "mfg" | "loan" | "test";
}

const INTENT_OPTIONS: PathwayOption[] = [
  {
    code: "MD-14",
    intentTitle: "Import a Foreign Device",
    plainDescription: "Bring medical devices manufactured outside India into the Indian market.",
    pathwayBadge: "Form MD-14",
    authority: "Central Licensing Authority (CDSCO HQ)",
    eligibleClasses: ["CLASS_A", "CLASS_B", "CLASS_C", "CLASS_D"],
    isImport: true,
    baseSlotsCount: 36,
    isAvailable: true,
    iconKey: "import",
  },
  {
    code: "MD-7",
    intentTitle: "Manufacture in India",
    plainDescription: "Produce Class C or D devices at your own Indian manufacturing facility.",
    pathwayBadge: "Form MD-7",
    authority: "Central Licensing Authority (CLA)",
    eligibleClasses: ["CLASS_C", "CLASS_D"],
    isImport: false,
    baseSlotsCount: 48,
    isAvailable: true,
    iconKey: "mfg",
  },
  {
    code: "MD-8",
    intentTitle: "Loan Manufacture in India",
    plainDescription: "Manufacture using another licensed Indian company's facility.",
    pathwayBadge: "Form MD-8 / MD-4",
    authority: "Central / State Authority",
    eligibleClasses: ["CLASS_C", "CLASS_D"],
    isImport: false,
    baseSlotsCount: 48,
    isAvailable: false,
    iconKey: "loan",
  },
  {
    code: "MD-12",
    intentTitle: "Test, Clinical Eval, or Demo Only",
    plainDescription: "Import or manufacture small quantities strictly for testing or R&D, not for sale.",
    pathwayBadge: "Form MD-12 / MD-16",
    authority: "Central Licensing Authority (CLA)",
    eligibleClasses: ["CLASS_A", "CLASS_B", "CLASS_C", "CLASS_D"],
    isImport: false,
    baseSlotsCount: 16,
    isAvailable: false,
    iconKey: "test",
  },
];

const RISK_CARDS: Array<{
  id: RiskClass;
  name: string;
  level: string;
  examples: string;
  badgeClass: string;
}> = [
  {
    id: "CLASS_A",
    name: "Class A",
    level: "Low Risk",
    examples: "Surgical dressings, thermometers, examination gloves",
    badgeClass: "bg-emerald-100 text-emerald-800",
  },
  {
    id: "CLASS_B",
    name: "Class B",
    level: "Low-Moderate Risk",
    examples: "Hypodermic needles, suction pumps, BP monitors",
    badgeClass: "bg-blue-100 text-blue-800",
  },
  {
    id: "CLASS_C",
    name: "Class C",
    level: "Moderate-High Risk",
    examples: "Pedicle screws, hemodialysis units, ICU ventilators",
    badgeClass: "bg-amber-100 text-amber-800",
  },
  {
    id: "CLASS_D",
    name: "Class D",
    level: "High Risk",
    examples: "Coronary stents, pacemakers, prosthetic heart valves",
    badgeClass: "bg-red-100 text-red-700",
  },
];

const MODALITY_CHOICES: Array<{ id: FilingModality; label: string }> = [
  { id: "FRESH", label: "New Application (Fresh)" },
  { id: "ENDORSEMENT", label: "Endorsement (Add Model)" },
  { id: "RENEWAL", label: "Retention / Renewal" },
  { id: "POST_APPROVAL_CHANGE", label: "Post-Approval Change" },
];

type QuestionStep = 1 | 2 | 3 | 4 | 5 | 6;

export default function OnboardingQuestionnairePage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const createSubmission = useCreateSubmission();
  const createProfile = useCreateProfile();
  const { data: profiles } = useProfiles();

  const [step, setStep] = useState<QuestionStep>(1);
  const [isLaunching, setIsLaunching] = useState<boolean>(false);

  // Q1: Intent & Modality
  const [selectedPathway, setSelectedPathway] = useState<string>("MD-14");
  const [modality, setModality] = useState<FilingModality>("FRESH");

  // Q2: Product Type & Risk Class
  const [deviceCategory, setDeviceCategory] = useState<DeviceCategory>("MEDICAL_DEVICE");
  const [riskClass, setRiskClass] = useState<RiskClass>("CLASS_C");

  // Q3: Plain-Language Device Family Name
  const [deviceFamilyName, setDeviceFamilyName] = useState<string>("");
  const [nameError, setNameError] = useState<boolean>(false);

  // Q4: 4 Yes/No Characteristics
  const [isSterile, setIsSterile] = useState<boolean>(true);
  const [containsSoftware, setContainsSoftware] = useState<boolean>(false);
  const [containsDrug, setContainsDrug] = useState<boolean>(false);
  const [containsAnimalTissue, setContainsAnimalTissue] = useState<boolean>(false);

  // Q5: Organizational Profiles or Direct Manual Entry
  const [profileMode, setProfileMode] = useState<"SAVED" | "MANUAL">("SAVED");
  const [agentProfileId, setAgentProfileId] = useState<string>("");
  const [mfgProfileId, setMfgProfileId] = useState<string>("");
  const [siteProfileId, setSiteProfileId] = useState<string>("");

  const [manualAgentName, setManualAgentName] = useState<string>("");
  const [manualAgentLicence, setManualAgentLicence] = useState<string>("");
  const [manualMfgName, setManualMfgName] = useState<string>("");
  const [manualMfgCountry, setManualMfgCountry] = useState<string>("Germany");
  const [manualSiteAddress, setManualSiteAddress] = useState<string>("");
  const [saveAsProfile, setSaveAsProfile] = useState<boolean>(true);

  const [submissionError, setSubmissionError] = useState<string | null>(null);

  const activePathway = useMemo(
    () => INTENT_OPTIONS.find((p) => p.code === selectedPathway) || INTENT_OPTIONS[0],
    [selectedPathway]
  );

  // Deduplicated saved profiles by type
  const agentProfiles = useMemo(() => {
    const list = (profiles || []).filter((p) => p.profile_type === "INDIAN_AGENT");
    const seen = new Set<string>();
    return list.filter((p) => {
      const k = p.name.trim().toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [profiles]);

  const mfgProfiles = useMemo(() => {
    const targetType = activePathway.isImport ? "FOREIGN_MANUFACTURER" : "DOMESTIC_MANUFACTURER";
    const list = (profiles || []).filter((p) => p.profile_type === targetType);
    const seen = new Set<string>();
    return list.filter((p) => {
      const k = p.name.trim().toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [profiles, activePathway.isImport]);

  const siteProfiles = useMemo(() => {
    const list = (profiles || []).filter((p) => p.profile_type === "MANUFACTURING_SITE");
    const seen = new Set<string>();
    return list.filter((p) => {
      const k = p.name.trim().toLowerCase();
      if (seen.has(k)) return false;
      seen.add(k);
      return true;
    });
  }, [profiles]);

  // Auto-select sensible default profiles when available
  useEffect(() => {
    if (activePathway.isImport && agentProfiles.length > 0 && !agentProfiles.some((p) => p.id === agentProfileId)) {
      setAgentProfileId(agentProfiles[0].id);
    }
    if (mfgProfiles.length > 0 && !mfgProfiles.some((p) => p.id === mfgProfileId)) {
      setMfgProfileId(mfgProfiles[0].id);
    }
    if (siteProfiles.length > 0 && !siteProfiles.some((p) => p.id === siteProfileId)) {
      setSiteProfileId(siteProfiles[0].id);
    }
  }, [activePathway.isImport, agentProfiles, mfgProfiles, siteProfiles, agentProfileId, mfgProfileId, siteProfileId]);

  const handleIntentSelect = (pathway: PathwayOption) => {
    if (!pathway.isAvailable) return;
    setSelectedPathway(pathway.code);
    if (!pathway.eligibleClasses.includes(riskClass)) {
      setRiskClass(pathway.eligibleClasses[0]);
    }
  };

  const handleNext = () => {
    setSubmissionError(null);
    if (step === 3 && !deviceFamilyName.trim()) {
      setNameError(true);
      return;
    }
    if (step < 6) {
      setStep((step + 1) as QuestionStep);
    }
  };

  const handleBack = () => {
    setSubmissionError(null);
    if (step > 1) {
      setStep((step - 1) as QuestionStep);
    }
  };

  // Estimate tailored steps vs hidden clutter for Q6 summary
  const hiddenRulesCount = useMemo(() => {
    let hidden = 0;
    if (!isSterile) hidden += 3;
    if (!containsSoftware) hidden += 3;
    if (!containsDrug) hidden += 3;
    if (!containsAnimalTissue) hidden += 3;
    return hidden;
  }, [isSterile, containsSoftware, containsDrug, containsAnimalTissue]);

  const estimatedActiveCount = Math.max(12, activePathway.baseSlotsCount - hiddenRulesCount);

  const handleLaunchWorkspace = async () => {
    setSubmissionError(null);
    if (!deviceFamilyName.trim()) {
      setNameError(true);
      setStep(3);
      return;
    }

    try {
      setIsLaunching(true);
      let resolvedApplicantId: string | undefined =
        profileMode === "SAVED" && activePathway.isImport ? agentProfileId || undefined : undefined;
      let resolvedMfgId: string | undefined =
        profileMode === "SAVED" ? mfgProfileId || undefined : undefined;
      let resolvedSiteId: string | undefined =
        profileMode === "SAVED" ? siteProfileId || undefined : undefined;

      if (profileMode === "MANUAL" && saveAsProfile) {
        if (activePathway.isImport && manualAgentName.trim()) {
          try {
            const agent = await createProfile.mutateAsync({
              profile_type: "INDIAN_AGENT",
              name: manualAgentName.trim(),
              data_payload: { wholesale_licence: manualAgentLicence.trim() || undefined },
            });
            resolvedApplicantId = agent.id;
          } catch (err) {
            console.warn("Could not save agent profile:", err);
          }
        }

        if (manualMfgName.trim()) {
          try {
            const mfg = await createProfile.mutateAsync({
              profile_type: activePathway.isImport ? "FOREIGN_MANUFACTURER" : "DOMESTIC_MANUFACTURER",
              name: manualMfgName.trim(),
              data_payload: {
                country: activePathway.isImport ? manualMfgCountry.trim() || undefined : "India",
                address: manualSiteAddress.trim() || undefined,
              },
            });
            resolvedMfgId = mfg.id;
          } catch (err) {
            console.warn("Could not save manufacturer profile:", err);
          }
        }

        if (manualSiteAddress.trim()) {
          try {
            const site = await createProfile.mutateAsync({
              profile_type: "MANUFACTURING_SITE",
              name: `${manualMfgName.trim() || "Manufacturing"} Facility`,
              data_payload: {
                address: manualSiteAddress.trim(),
                country: activePathway.isImport ? manualMfgCountry.trim() : "India",
              },
            });
            resolvedSiteId = site.id;
          } catch (err) {
            console.warn("Could not save site profile:", err);
          }
        }
      }

      const manualPortalFields =
        profileMode === "MANUAL"
          ? {
              indian_agent_name: manualAgentName.trim() || undefined,
              wholesale_licence_no: manualAgentLicence.trim() || undefined,
              foreign_mfr_name: manualMfgName.trim() || undefined,
              foreign_mfr_country: manualMfgCountry.trim() || undefined,
              foreign_site_address: manualSiteAddress.trim() || undefined,
              domestic_mfr_name: manualMfgName.trim() || undefined,
              mfg_premises_address: manualSiteAddress.trim() || undefined,
            }
          : {};

      const result = await createSubmission.mutateAsync({
        pathway_code: selectedPathway,
        filing_modality: modality,
        device_category: deviceCategory,
        risk_class: riskClass,
        device_family_name: deviceFamilyName.trim(),
        regulatory_context: {
          device_family_name: deviceFamilyName.trim(),
          is_sterile: isSterile,
          contains_software: containsSoftware,
          contains_medicinal_substance: containsDrug,
          contains_animal_tissue: containsAnimalTissue,
          portal_fields: manualPortalFields,
        },
        applicant_profile_id: resolvedApplicantId,
        manufacturer_profile_id: resolvedMfgId,
        site_profile_id: resolvedSiteId,
      });

      queryClient.setQueryData(["submission", result.id], result);
      router.push(`/submissions/${result.id}`);
    } catch (err: unknown) {
      setIsLaunching(false);
      const msg = err instanceof Error ? err.message : "Failed to initialize submission workspace.";
      setSubmissionError(msg);
    }
  };

  const progressPercent = Math.round((step / 6) * 100);

  const renderIntentIcon = (key: PathwayOption["iconKey"]) => {
    switch (key) {
      case "import":
        return <Globe className="h-5 w-5" />;
      case "mfg":
        return <Factory className="h-5 w-5" />;
      case "loan":
        return <Handshake className="h-5 w-5" />;
      case "test":
        return <FlaskConical className="h-5 w-5" />;
    }
  };

  return (
    <div className="min-h-[calc(100vh-3.5rem)] bg-slate-50 px-4 py-8 sm:px-6">
      <div className="mx-auto max-w-3xl">
        {/* Clean Questionnaire Top Bar */}
        <div className="mb-8 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
          <div className="flex items-center justify-between gap-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-blue-600">
              <Sparkles className="h-4 w-4" />
              <span>New Submission Questionnaire</span>
            </div>

            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 hover:text-slate-900 transition-colors"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Save & Exit</span>
            </Link>
          </div>

          {/* Linear Progress Meter */}
          <div className="mt-4 space-y-2">
            <div className="flex items-center justify-between text-xs">
              <span className="font-bold text-slate-800">Question {step} of 6</span>
              <span className="font-mono font-semibold text-blue-700">{progressPercent}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full bg-blue-600 transition-all duration-300"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* QUESTION CARD CANVAS */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 sm:p-8 shadow-xs">
          {/* Q1: Intent Selection */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  What kind of approval are you applying for?
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Pick the option that best matches your business activity in India.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {INTENT_OPTIONS.map((opt) => {
                  const isSelected = selectedPathway === opt.code;
                  return (
                    <button
                      key={opt.code}
                      type="button"
                      disabled={!opt.isAvailable}
                      onClick={() => handleIntentSelect(opt)}
                      className={`flex flex-col text-left rounded-2xl border p-5 transition-all ${
                        !opt.isAvailable
                          ? "cursor-not-allowed border-slate-200 bg-slate-50/70 opacity-60"
                          : isSelected
                          ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20"
                          : "border-slate-200 bg-white hover:border-blue-300 hover:bg-slate-50/60"
                      }`}
                    >
                      <div className="flex items-center justify-between w-full mb-3">
                        <div
                          className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                            isSelected
                              ? "bg-blue-600 text-white"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {renderIntentIcon(opt.iconKey)}
                        </div>
                        <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-bold text-slate-700">
                          {opt.isAvailable ? opt.pathwayBadge : "Coming Phase 3"}
                        </span>
                      </div>

                      <div className="text-sm font-bold text-slate-900">{opt.intentTitle}</div>
                      <p className="mt-1 text-xs text-slate-500 leading-relaxed">
                        {opt.plainDescription}
                      </p>
                    </button>
                  );
                })}
              </div>

              {/* Filing Modality Chip Bar */}
              <div className="border-t border-slate-100 pt-5">
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  Application Type
                </label>
                <div className="flex flex-wrap gap-2">
                  {MODALITY_CHOICES.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => setModality(m.id)}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-semibold border transition-colors ${
                        modality === m.id
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* Q2: Product Type & Risk Class */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  What type of product is this, and what is its risk class?
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  We automatically filter out ineligible risk classes for {activePathway.pathwayBadge}.
                </p>
              </div>

              {/* 1. Product Type */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  1. Product Type
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {[
                    {
                      id: "MEDICAL_DEVICE" as DeviceCategory,
                      title: "Medical Device",
                      desc: "Instruments, implants, machines, or surgical supplies",
                    },
                    {
                      id: "IVD" as DeviceCategory,
                      title: "In-Vitro Diagnostic (IVD)",
                      desc: "Test kits, reagents, or lab analyzers for specimens",
                    },
                  ].map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setDeviceCategory(cat.id)}
                      className={`flex flex-col text-left rounded-xl border p-4 transition-all ${
                        deviceCategory === cat.id
                          ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20"
                          : "border-slate-200 bg-white hover:border-slate-300"
                      }`}
                    >
                      <span className="text-sm font-bold text-slate-900">{cat.title}</span>
                      <span className="text-xs text-slate-500 mt-0.5">{cat.desc}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* 2. Risk Class */}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2.5">
                  2. Risk Level
                </label>

                {selectedPathway === "MD-7" && (
                  <div className="mb-3 rounded-xl border border-amber-200 bg-amber-50/70 px-3.5 py-2.5 text-xs text-amber-900">
                    <strong>Note:</strong> Form MD-7 covers Class C &amp; D domestic manufacturing only. Class A &amp; B routes (Form MD-3) unlock in Phase 3.
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {RISK_CARDS.map((rc) => {
                    const isEligible = activePathway.eligibleClasses.includes(rc.id);
                    const isSelected = riskClass === rc.id;

                    return (
                      <button
                        key={rc.id}
                        type="button"
                        disabled={!isEligible}
                        onClick={() => isEligible && setRiskClass(rc.id)}
                        className={`flex flex-col text-left rounded-xl border p-4 transition-all ${
                          !isEligible
                            ? "cursor-not-allowed opacity-45 bg-slate-50 border-slate-200"
                            : isSelected
                            ? "border-blue-600 bg-blue-50/50 ring-2 ring-blue-600/20"
                            : "border-slate-200 bg-white hover:border-blue-300"
                        }`}
                      >
                        <div className="flex items-center justify-between w-full">
                          <span className="text-sm font-bold text-slate-900">{rc.name}</span>
                          <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${rc.badgeClass}`}>
                            {rc.level}
                          </span>
                        </div>
                        <span className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                          e.g. {rc.examples}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* Q3: Device Family Name */}
          {step === 3 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  What is the name of your device family?
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Think of this as the common brand or product line name printed on your product label. Individual model sizes and variants come later.
                </p>
              </div>

              <div>
                <input
                  type="text"
                  autoFocus
                  value={deviceFamilyName}
                  onChange={(e) => {
                    setDeviceFamilyName(e.target.value);
                    if (e.target.value.trim()) setNameError(false);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") handleNext();
                  }}
                  placeholder="e.g., OrthoSpine Pedicle Screw System"
                  className={`w-full rounded-xl border px-4 py-3.5 text-base font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 ${
                    nameError
                      ? "border-red-500 bg-red-50/30 focus:ring-red-500/20"
                      : "border-slate-300 focus:border-blue-500 focus:ring-blue-500/20"
                  }`}
                />
                {nameError && (
                  <p className="mt-2 flex items-center gap-1.5 text-xs font-semibold text-red-600">
                    <AlertCircle className="h-4 w-4" />
                    <span>Please enter a brand or device family name to continue.</span>
                  </p>
                )}
              </div>

              <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4 flex items-start gap-3 text-xs text-blue-900">
                <HelpCircle className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
                <div>
                  <strong className="block font-bold">Plain-English Tip</strong>
                  <span className="text-blue-800">
                    If you sell one product in 12 sizes (like 5mm, 6mm, 7mm screws), enter the shared product line name here. This keeps your entire submission organized under one umbrella.
                  </span>
                </div>
              </div>
            </div>
          )}

          {/* Q4: 4 Yes/No Quick Characteristics */}
          {step === 4 && (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-bold text-slate-900">
                  Does your device have any of these features?
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Click Yes or No so we can automatically hide paperwork that does not apply to your product.
                </p>
              </div>

              <div className="space-y-3">
                {[
                  {
                    label: "Is the device supplied sterile?",
                    hint: "Select Yes if sterilized before packaging (EO, Gamma, Steam).",
                    value: isSterile,
                    setter: setIsSterile,
                  },
                  {
                    label: "Does it include software or AI/ML?",
                    hint: "Select Yes if it runs firmware, diagnostic software, or mobile apps.",
                    value: containsSoftware,
                    setter: setContainsSoftware,
                  },
                  {
                    label: "Does it contain a medicinal or drug substance?",
                    hint: "For example, drug-eluting stents or antimicrobial coatings.",
                    value: containsDrug,
                    setter: setContainsDrug,
                  },
                  {
                    label: "Does it contain animal or human tissue derivatives?",
                    hint: "For example, bovine heart valves or animal-derived collagen.",
                    value: containsAnimalTissue,
                    setter: setContainsAnimalTissue,
                  },
                ].map((q, idx) => (
                  <div
                    key={idx}
                    className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/40 p-4"
                  >
                    <div>
                      <div className="text-sm font-bold text-slate-900">
                        {idx + 1}. {q.label}
                      </div>
                      <div className="text-xs text-slate-500 mt-0.5">{q.hint}</div>
                    </div>

                    <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => q.setter(true)}
                        className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                          q.value
                            ? "bg-blue-600 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        Yes
                      </button>
                      <button
                        type="button"
                        onClick={() => q.setter(false)}
                        className={`rounded-lg px-4 py-1.5 text-xs font-bold transition-colors ${
                          !q.value
                            ? "bg-slate-800 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        No
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Q5: Company Profiles */}
          {step === 5 && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h1 className="text-xl font-bold text-slate-900">
                    Who are the companies involved?
                  </h1>
                  <p className="mt-1 text-sm text-slate-500">
                    Select saved company profiles, or enter company names directly for this filing.
                  </p>
                </div>

                <div className="inline-flex rounded-xl bg-slate-100 p-1 border border-slate-200 shrink-0">
                  <button
                    type="button"
                    onClick={() => setProfileMode("SAVED")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                      profileMode === "SAVED"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Saved Profiles
                  </button>
                  <button
                    type="button"
                    onClick={() => setProfileMode("MANUAL")}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-all ${
                      profileMode === "MANUAL"
                        ? "bg-white text-blue-700 shadow-xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    + Enter New
                  </button>
                </div>
              </div>

              {profileMode === "SAVED" ? (
                <div className="space-y-5">
                  {activePathway.isImport && (
                    <div>
                      <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                        Authorized Indian Agent (Importer)
                      </label>
                      {agentProfiles.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600 flex items-center justify-between">
                          <span>No saved Indian Agent profiles yet.</span>
                          <button
                            type="button"
                            onClick={() => setProfileMode("MANUAL")}
                            className="font-bold text-blue-600 hover:underline"
                          >
                            Enter manually &rarr;
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                          {agentProfiles.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => setAgentProfileId(p.id)}
                              className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                                agentProfileId === p.id
                                  ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600"
                                  : "border-slate-200 hover:border-slate-300"
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="text-xs font-bold text-slate-900 truncate">{p.name}</div>
                                <div className="text-[11px] text-slate-500">
                                  Licence: {(p.data_payload?.wholesale_licence as string) || (p.data_payload?.licence_number as string) || "On File"}
                                </div>
                              </div>
                              {agentProfileId === p.id && <Check className="h-4 w-4 text-blue-600 shrink-0" />}
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      {activePathway.isImport ? "Foreign Manufacturer" : "Indian Manufacturer"}
                    </label>
                    {mfgProfiles.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600 flex items-center justify-between">
                        <span>No saved Manufacturer profiles yet.</span>
                        <button
                          type="button"
                          onClick={() => setProfileMode("MANUAL")}
                          className="font-bold text-blue-600 hover:underline"
                        >
                          Enter manually &rarr;
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {mfgProfiles.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setMfgProfileId(p.id)}
                            className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                              mfgProfileId === p.id
                                ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600"
                                : "border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">{p.name}</div>
                              <div className="text-[11px] text-slate-500">
                                {(p.data_payload?.country as string) || "India"}
                              </div>
                            </div>
                            {mfgProfileId === p.id && <Check className="h-4 w-4 text-blue-600 shrink-0" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider text-slate-500 mb-2">
                      Manufacturing Factory Site
                    </label>
                    {siteProfiles.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 p-4 text-xs text-slate-600 flex items-center justify-between">
                        <span>No saved Factory Site profiles yet (optional).</span>
                        <button
                          type="button"
                          onClick={() => setProfileMode("MANUAL")}
                          className="font-bold text-blue-600 hover:underline"
                        >
                          Enter manually &rarr;
                        </button>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {siteProfiles.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => setSiteProfileId(p.id)}
                            className={`flex items-center justify-between rounded-xl border p-3.5 text-left transition-all ${
                              siteProfileId === p.id
                                ? "border-blue-600 bg-blue-50/50 ring-1 ring-blue-600"
                                : "border-slate-200 hover:border-slate-300"
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-bold text-slate-900 truncate">{p.name}</div>
                              <div className="text-[11px] text-slate-500 truncate">
                                {(p.data_payload?.address as string) || "Certified Facility"}
                              </div>
                            </div>
                            {siteProfileId === p.id && <Check className="h-4 w-4 text-blue-600 shrink-0" />}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/60 p-5 text-xs">
                  <div className="flex items-center gap-2 font-bold text-blue-700 uppercase tracking-wider">
                    <PenLine className="h-4 w-4" />
                    <span>Quick Company Entry</span>
                  </div>

                  {activePathway.isImport && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Indian Agent Company Name
                        </label>
                        <input
                          type="text"
                          value={manualAgentName}
                          onChange={(e) => setManualAgentName(e.target.value)}
                          placeholder="e.g., MedLife India Pvt Ltd"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Wholesale Licence Number
                        </label>
                        <input
                          type="text"
                          value={manualAgentLicence}
                          onChange={(e) => setManualAgentLicence(e.target.value)}
                          placeholder="e.g., DL-20B/21B-4491"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-mono"
                        />
                      </div>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block font-semibold text-slate-700 mb-1">
                        {activePathway.isImport ? "Foreign Manufacturer Name" : "Manufacturer Legal Name"}
                      </label>
                      <input
                        type="text"
                        value={manualMfgName}
                        onChange={(e) => setManualMfgName(e.target.value)}
                        placeholder="e.g., SpineCraft GmbH"
                        className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                      />
                    </div>
                    {activePathway.isImport && (
                      <div>
                        <label className="block font-semibold text-slate-700 mb-1">
                          Country of Origin
                        </label>
                        <input
                          type="text"
                          value={manualMfgCountry}
                          onChange={(e) => setManualMfgCountry(e.target.value)}
                          placeholder="e.g., Germany"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                        />
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block font-semibold text-slate-700 mb-1">
                      Factory Address
                    </label>
                    <input
                      type="text"
                      value={manualSiteAddress}
                      onChange={(e) => setManualSiteAddress(e.target.value)}
                      placeholder="Full street address, city, and country"
                      className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs"
                    />
                  </div>

                  <label className="flex items-center gap-2 pt-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={saveAsProfile}
                      onChange={(e) => setSaveAsProfile(e.target.checked)}
                      className="rounded border-slate-300 text-blue-600"
                    />
                    <span className="font-semibold text-slate-800">
                      Save these companies to reuse in future submissions
                    </span>
                  </label>
                </div>
              )}
            </div>
          )}

          {/* Q6: Tailored Journey Ready Summary */}
          {step === 6 && (
            <div className="space-y-6">
              <div>
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800 mb-3">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Questionnaire Complete</span>
                </div>
                <h1 className="text-xl font-bold text-slate-900">
                  Your personalized filing journey is ready!
                </h1>
                <p className="mt-1 text-sm text-slate-500">
                  Your workspace will guide you one step at a time — without overwhelming checklists.
                </p>
              </div>

              {/* Clean Summary Strip */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-4 flex flex-wrap items-center gap-x-6 gap-y-2 text-xs">
                <div>
                  <span className="text-slate-400 font-semibold block">Pathway</span>
                  <span className="font-bold text-slate-900">{activePathway.pathwayBadge} ({modality})</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">Device Family</span>
                  <span className="font-bold text-slate-900">{deviceFamilyName}</span>
                </div>
                <div>
                  <span className="text-slate-400 font-semibold block">Category &amp; Risk</span>
                  <span className="font-bold text-slate-900">
                    {deviceCategory === "IVD" ? "IVD" : "Medical Device"} • {riskClass.replace("_", " ")}
                  </span>
                </div>
              </div>

              {/* Activated vs Hidden Comparison */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-emerald-900">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    <span>~{estimatedActiveCount} Applicable Steps Activated</span>
                  </div>
                  <p className="mt-1 text-xs text-emerald-800">
                    Tailored specifically to your device characteristics and {activePathway.pathwayBadge} requirements.
                  </p>
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-slate-700">
                    <EyeOff className="h-4 w-4 text-slate-500" />
                    <span>{hiddenRulesCount} Non-Applicable Items Hidden</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Irrelevant sterilization, software, drug, or tissue paperwork is automatically tucked away.
                  </p>
                </div>
              </div>

              {submissionError && (
                <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-xs text-red-900 flex items-start gap-2.5">
                  <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                  <span>{submissionError}</span>
                </div>
              )}
            </div>
          )}

          {/* Card Footer Navigation */}
          <div className="mt-8 flex items-center justify-between border-t border-slate-100 pt-5">
            {step > 1 ? (
              <button
                type="button"
                onClick={handleBack}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>
            ) : (
              <div className="flex items-center gap-1.5 text-xs text-slate-400">
                <Building2 className="h-3.5 w-3.5" />
                <span>Guided MDR 2017 Setup</span>
              </div>
            )}

            {step < 6 ? (
              <button
                type="button"
                onClick={handleNext}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-5 py-2.5 text-xs font-bold text-white shadow-xs hover:bg-blue-700 transition-colors"
              >
                <span>Next Question</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={isLaunching || createSubmission.isPending}
                onClick={handleLaunchWorkspace}
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-6 py-2.5 text-xs font-bold text-white shadow-sm hover:bg-blue-700 disabled:opacity-70 transition-colors"
              >
                {isLaunching || createSubmission.isPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Opening Guided Workspace...</span>
                  </>
                ) : (
                  <>
                    <span>Start Guided Workspace</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
