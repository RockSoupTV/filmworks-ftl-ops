"use client";

import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpDown,
  Calendar,
  Check,
  Clapperboard,
  Compass,
  Download,
  ExternalLink,
  LayoutGrid,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Navigation,
  Newspaper,
  Phone,
  Plus,
  Printer,
  Search,
  Share2,
  Smartphone,
  Star,
  Table2,
  Tablet,
  Ticket,
  Trash2,
  Users,
  X,
} from "lucide-react";
import vendorsRaw from "@/data/vendors.json";
import crewsRaw from "@/data/crews.json";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import type {
  CrewMember,
  EventItem,
  FeedItem,
  GazetteItem,
  MeetingItem,
  Vendor,
} from "@/lib/types";

const BASE_VENDORS: Vendor[] = vendorsRaw as Vendor[];
const CREWS: CrewMember[] = crewsRaw as CrewMember[];

const MASTER_SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1Lf_w--yIzP2Crh9J1_cuAm2OSR0THCi3bJS8mrNfQ0U/edit";
const SUNDAZE_SHEET_URL =
  process.env.NEXT_PUBLIC_SUNDAZE_SHEET_URL ||
  "https://docs.google.com/spreadsheets/d/1OVkslJPoq_uX7cKos9U4x8eLKAhaHxP7-SBHeAeBCfw/edit";
const WINGATE_ORIGIN = "1300 NW 31st Ave, Fort Lauderdale, FL 33311";

const CAT_ICONS: Record<string, string> = {
  "Food & Catering": "🍽️",
  "Hair & Makeup": "💄",
  "Studios & Stages": "🎥",
  "Camera & Lens": "📷",
  "Grip & Lighting": "💡",
  "Wardrobe & Props": "🎭",
  "Trailers & Cars": "🚐",
  "Casting & Talent": "🌟",
  "Post & Sound": "🎚️",
  "Drones & Stunts": "🚁",
  "Locations & Permits": "🗺️",
  "Insurance & Ops": "🛡️",
  "Set Build & Supplies": "🪵",
  "Police & Permits": "🚔",
};

// Verified factual reference intelligence only — zero fake/demo appointments or made-up events.
const VERIFIED_REFERENCE_FEED: FeedItem[] = [
  {
    id: "ref-1",
    category: "Taxes & Rebates",
    source_label: "Verified Policy · Film Lauderdale",
    source_url: "https://filmlauderdale.org/film-television-incentive-programs/",
    title: "Broward Film & TV Rebate Tiers Active: 20% to 30% Local Spend Stack",
    summary:
      "Standard tier: 20% up to $800K; High Impact: 20% up to $2M ($5M min spend); Scripted Series: 25% up to $5M ($12M min spend); Multi-Project: 30% up to $2.5M.",
  },
  {
    id: "ref-2",
    category: "Taxes & Rebates",
    source_label: "Verified Policy · Federal Watch",
    title: "Federal Film Production Tax Credit Legislation Watch (20%–30% U.S. Labor)",
    summary:
      "Tracking federal U.S. production labor credit proposals (20% base up to 30% uplifts) that stack directly on top of Broward county rebates for Wingate soundstage bookings.",
  },
  {
    id: "ref-3",
    category: "New Shoots",
    source_label: "Verified Reference · Tri-County Permits",
    source_url: "https://filmlauderdale.org",
    title: "Tri-County Film Permit Timelines & Off-Duty Police Contacts",
    summary:
      "Film Lauderdale (27 Broward cities, 954-357-8788), PBFilm (3-day public permits; watch Town of Palm Beach blackouts), and FilMiami Apply4 (3–7 business days, 305-375-3288).",
  },
  {
    id: "ref-4",
    category: "Content & AI",
    source_label: "Verified Campus Spec · Wingate",
    title: "FilmWorks Fort Lauderdale: 132,125 SF Build-to-Suit Stages + AI Compute Campus",
    summary:
      "61-acre Wingate site (1300–1400 NW 31st Ave) pairing Buffalo FilmWorks production stages with northern AI/neocloud compute and 2nd-floor creator space.",
  },
];

// Real rows synced from Brian's Sundaze Gazette Newsroom Google Sheet
const REAL_GAZETTE_QUEUE: GazetteItem[] = [
  {
    id: "sg-007",
    story_code: "SG-007",
    status: "Ready to Draft",
    category: "Entertainment",
    title: "Why South Florida Could Become a Bigger Film and Content Hub",
    angle: "Position Fort Lauderdale & Wingate as a major creator, AI, and production market.",
  },
  {
    id: "sg-006",
    story_code: "SG-006",
    status: "Researching",
    category: "Food & Lifestyle",
    title: "Best Local Spots to Film, Eat, and Meet in Broward",
    angle: "Blend local Broward restaurants, filming locations, and creator-economy utility.",
  },
  {
    id: "sg-001",
    story_code: "SG-001",
    status: "Idea",
    category: "Broward Development",
    title: "Real Estate and Development: Following the Money Across Broward and Palm Beach",
    angle: "Track public/private capital, CRA decisions, and major projects.",
  },
];

type TabKey = "vendors" | "crews" | "events" | "feed" | "meetings" | "gazette" | "map";
type DeviceMode = "auto" | "desktop" | "tablet" | "phone" | "flip";
type SortMode = "broward" | "phone" | "vetted" | "az";

function countyBadgeClass(county: string): string {
  if (county === "Broward") return "bg-emerald-500/15 text-emerald-300 border border-emerald-500/30";
  if (county === "Palm Beach") return "bg-sky-500/15 text-sky-300 border border-sky-500/30";
  if (county === "Miami-Dade") return "bg-amber-500/15 text-amber-300 border border-amber-500/30";
  return "bg-violet-500/15 text-violet-300 border border-violet-500/30";
}

function hasWarningFlag(v: Vendor): boolean {
  return Boolean(v.RedFlags && /red flag|1\.0\/5|complaint|damage|delay|warning|caution/i.test(v.RedFlags));
}

function firstPhoneHref(raw?: string): string | null {
  if (!raw) return null;
  const m = raw.match(/(\+?\d[\d\-\(\)\s]{8,}\d)/);
  if (!m) return null;
  const digits = m[1].replace(/[^\d+]/g, "");
  return digits.length >= 10 ? `tel:${digits}` : null;
}

function wingateDirectionsUrl(dest: string): string {
  return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(
    WINGATE_ORIGIN
  )}&destination=${encodeURIComponent(dest + ", Florida")}`;
}

function gcalUrl(title: string, date: string, time: string, location: string, details: string): string {
  const d = (date || new Date().toISOString().slice(0, 10)).replace(/-/g, "");
  const t = (time || "11:00").replace(":", "") + "00";
  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${encodeURIComponent(
    title
  )}&dates=${d}T${t}/${d}T${t}&location=${encodeURIComponent(location)}&details=${encodeURIComponent(details)}`;
}

function execMailto(subject: string, body: string): string {
  return `mailto:?subject=${encodeURIComponent("[FilmWorks Exec Share] " + subject)}&body=${encodeURIComponent(
    body + "\n\n— Sent from FilmWorks FTL Ops"
  )}`;
}

export default function FilmWorksApp() {
  const [tab, setTab] = useState<TabKey>("vendors");
  const [deviceMode, setDeviceMode] = useState<DeviceMode>("auto");
  const [viewStyle, setViewStyle] = useState<"cards" | "table">("table");
  const [showAllList, setShowAllList] = useState<boolean>(false);
  const [sortMode, setSortMode] = useState<SortMode>("broward");
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [countyFilter, setCountyFilter] = useState<string>("All");
  const [onlyVetted, setOnlyVetted] = useState<boolean>(false);
  const [onlyRedFlags, setOnlyRedFlags] = useState<boolean>(false);
  const [search, setSearch] = useState<string>("");
  const [crewCounty, setCrewCounty] = useState<string>("All");
  const [crewSearch, setCrewSearch] = useState<string>("");
  const [eventFilter, setEventFilter] = useState<string>("All");
  const [feedFilter, setFeedFilter] = useState<string>("All");

  const [activeVendor, setActiveVendor] = useState<Vendor | null>(null);
  const [mobileModalOpen, setMobileModalOpen] = useState<boolean>(false);
  const [moreDrawerOpen, setMoreDrawerOpen] = useState<boolean>(false);
  const [showEventModal, setShowEventModal] = useState(false);
  const [showLogModal, setShowLogModal] = useState(false);
  const [showAddVendorModal, setShowAddVendorModal] = useState(false);
  const [toastMsg, setToastMsg] = useState<string>("");

  // Live responsive viewport detection (Flip/Cover <=385, Phone <=767, Tablet/Z-Fold <=1199, Widescreen Desktop >=1200)
  const [viewportW, setViewportW] = useState<number>(1440);
  useLayoutEffect(() => {
    const update = () => setViewportW(window.innerWidth);
    update();
    window.addEventListener("resize", update);
    const vv = window.visualViewport;
    vv?.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      vv?.removeEventListener("resize", update);
    };
  }, []);

  // Desktop opens on the full sortable table. Tablet and phones keep the
  // department directory (cards) so a 1024px screen is not a squeezed spreadsheet.
  const seededLayout = useRef(false);
  useEffect(() => {
    if (seededLayout.current) return;
    seededLayout.current = true;
    if (window.innerWidth >= 1200) {
      setShowAllList(true);
      setViewStyle("table");
    } else {
      setViewStyle("cards");
    }
  }, []);

  const effectiveDevice: Exclude<DeviceMode, "auto"> =
    deviceMode !== "auto"
      ? deviceMode
      : viewportW <= 385
      ? "flip"
      : viewportW < 768
      ? "phone"
      : viewportW < 1200
      ? "tablet"
      : "desktop";

  const isDesktop = effectiveDevice === "desktop";
  const isTablet = effectiveDevice === "tablet";
  const isFlip = effectiveDevice === "flip";
  const isMobileShell = !isDesktop && !isTablet;

  // Auth state (only active when Supabase env vars are configured)
  const [authChecked, setAuthChecked] = useState<boolean>(!isSupabaseConfigured);
  const [userEmail, setUserEmail] = useState<string | null>(
    isSupabaseConfigured ? null : "Brian D'Antoni"
  );
  const [authorized, setAuthorized] = useState<boolean>(!isSupabaseConfigured);
  const [loginEmail, setLoginEmail] = useState<string>("");
  const [magicLinkSent, setMagicLinkSent] = useState<boolean>(false);
  const [authError, setAuthError] = useState<string>("");

  // App Data — ZERO demo/placeholder meetings or events!
  const [customVendors, setCustomVendors] = useState<Vendor[]>([]);
  const [meetings, setMeetings] = useState<MeetingItem[]>([]);
  const [events, setEvents] = useState<EventItem[]>([]);
  const [feed, setFeed] = useState<FeedItem[]>(VERIFIED_REFERENCE_FEED);
  const [gazette, setGazette] = useState<GazetteItem[]>(REAL_GAZETTE_QUEUE);
  const [vendorNotes, setVendorNotes] = useState<Record<string, string>>({});

  const allVendors = useMemo(() => [...customVendors, ...BASE_VENDORS], [customVendors]);

  // Modal Form States
  const [mExec, setMExec] = useState("Brian D'Antoni");
  const [mFormat, setMFormat] = useState("Zoom / Video Call");
  const [mDate, setMDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mTime, setMTime] = useState("11:00");
  const [mNotes, setMNotes] = useState("");
  const [vNoteDraft, setVNoteDraft] = useState("");

  const [evTitle, setEvTitle] = useState("");
  const [evCounty, setEvCounty] = useState("Broward");
  const [evType, setEvType] = useState("Film & Industry");
  const [evDate, setEvDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [evTime, setEvTime] = useState("18:00");
  const [evVenue, setEvVenue] = useState("");
  const [evNotes, setEvNotes] = useState("");

  const [logCat, setLogCat] = useState("Taxes & Rebates");
  const [logTitle, setLogTitle] = useState("");
  const [logBody, setLogBody] = useState("");

  // Add Vendor Form State
  const [nvName, setNvName] = useState("");
  const [nvCat, setNvCat] = useState("Food & Catering");
  const [nvCounty, setNvCounty] = useState("Broward");
  const [nvCity, setNvCity] = useState("Fort Lauderdale");
  const [nvPhone, setNvPhone] = useState("");
  const [nvOwner, setNvOwner] = useState("");
  const [nvEmail, setNvEmail] = useState("");
  const [nvWebsite, setNvWebsite] = useState("");
  const [nvSpecialty, setNvSpecialty] = useState("");

  const notify = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(""), 2600);
  };

  // Load persisted data & purge any legacy demo localStorage items automatically
  useEffect(() => {
    try {
      localStorage.removeItem("fw_prod_meetings");
      localStorage.removeItem("fw_prod_events");
    } catch {
      // ignore
    }

    const sb = getSupabase();
    if (!sb) {
      try {
        const sm = localStorage.getItem("fw_live_v3_meetings");
        const se = localStorage.getItem("fw_live_v3_events");
        const sf = localStorage.getItem("fw_live_v3_feed");
        const sg = localStorage.getItem("fw_live_v3_gazette");
        const sn = localStorage.getItem("fw_live_v3_notes");
        const sv = localStorage.getItem("fw_live_v3_custom_vendors");
        if (sm) setMeetings(JSON.parse(sm));
        if (se) setEvents(JSON.parse(se));
        if (sf) setFeed(JSON.parse(sf));
        if (sg) setGazette(JSON.parse(sg));
        if (sn) setVendorNotes(JSON.parse(sn));
        if (sv) setCustomVendors(JSON.parse(sv));
      } catch {
        // ignore storage errors
      }
      return;
    }

    const initSupabase = async () => {
      const { data: sessionData } = await sb.auth.getSession();
      const email = sessionData.session?.user?.email || null;
      setUserEmail(email);

      if (email) {
        const { data: allowRow } = await sb
          .from("allowed_executives")
          .select("email, full_name")
          .ilike("email", email)
          .eq("active", true)
          .maybeSingle();

        if (allowRow) {
          setAuthorized(true);
          setMExec(allowRow.full_name || email);
          const [mRes, eRes, fRes, gRes, nRes] = await Promise.all([
            sb.from("meetings").select("*").order("meeting_date", { ascending: true }),
            sb.from("events").select("*").order("event_date", { ascending: true }),
            sb.from("daily_briefings").select("*").order("created_at", { ascending: false }).limit(40),
            sb.from("gazette_pitches").select("*").order("created_at", { ascending: false }).limit(40),
            sb.from("vendor_notes").select("*"),
          ]);
          if (mRes.data) setMeetings(mRes.data as MeetingItem[]);
          if (eRes.data) setEvents(eRes.data as EventItem[]);
          if (fRes.data && fRes.data.length) setFeed(fRes.data as FeedItem[]);
          if (gRes.data && gRes.data.length) setGazette(gRes.data as GazetteItem[]);
          if (nRes.data) {
            const map: Record<string, string> = {};
            for (const row of nRes.data) map[row.vendor_name] = row.private_notes || "";
            setVendorNotes(map);
          }
        } else {
          setAuthorized(false);
        }
      }
      setAuthChecked(true);
    };

    initSupabase();
  }, []);

  const persistLocal = (
    nextMeetings = meetings,
    nextEvents = events,
    nextFeed = feed,
    nextGazette = gazette,
    nextNotes = vendorNotes,
    nextCustomVendors = customVendors
  ) => {
    if (isSupabaseConfigured) return;
    try {
      localStorage.setItem("fw_live_v3_meetings", JSON.stringify(nextMeetings));
      localStorage.setItem("fw_live_v3_events", JSON.stringify(nextEvents));
      localStorage.setItem("fw_live_v3_feed", JSON.stringify(nextFeed));
      localStorage.setItem("fw_live_v3_gazette", JSON.stringify(nextGazette));
      localStorage.setItem("fw_live_v3_notes", JSON.stringify(nextNotes));
      localStorage.setItem("fw_live_v3_custom_vendors", JSON.stringify(nextCustomVendors));
    } catch {
      // ignore
    }
  };

  const handleMagicLinkSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    const sb = getSupabase();
    if (!sb || !loginEmail.trim()) return;
    const { error } = await sb.auth.signInWithOtp({
      email: loginEmail.trim(),
      options: { emailRedirectTo: window.location.origin },
    });
    if (error) setAuthError(error.message);
    else setMagicLinkSent(true);
  };

  const handleGoogleSignIn = async () => {
    const sb = getSupabase();
    if (!sb) return;
    await sb.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: window.location.origin },
    });
  };

  const handleSignOut = async () => {
    const sb = getSupabase();
    if (!sb) return;
    await sb.auth.signOut();
    setUserEmail(null);
    setAuthorized(false);
  };

  const shareItem = async (title: string, text: string, url?: string) => {
    const shareUrl = url || window.location.href;
    const payload = `${title}\n${text}\n${shareUrl}`;
    if (typeof navigator !== "undefined" && navigator.share) {
      try {
        await navigator.share({ title, text, url: shareUrl });
        return;
      } catch {
        // fallback
      }
    }
    try {
      await navigator.clipboard.writeText(payload);
      notify("Copied link & summary to clipboard");
    } catch {
      notify("Ready to share");
    }
  };

  const allCategories = useMemo(
    () => Array.from(new Set(allVendors.map((v) => v.Category))),
    [allVendors]
  );

  const filteredVendors = useMemo(() => {
    const list = allVendors.filter((v) => {
      if (selectedCategory && v.Category !== selectedCategory) return false;
      if (onlyVetted && !v.Phone && !v.Rating) return false;
      if (onlyRedFlags && !hasWarningFlag(v)) return false;
      if (countyFilter === "Rebate") {
        if (!v.Rebate.toLowerCase().includes("broward") && v.County !== "Broward") return false;
      } else if (countyFilter !== "All" && v.County !== countyFilter) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        return `${v.Name} ${v.Category} ${v.City} ${v.Address || ""} ${v.Specialty} ${v.County} ${v.Phone || ""} ${v.Owner || ""} ${v.Rating || ""} ${v.RedFlags || ""} ${v.DealAngle || ""}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });

    const countyRank: Record<string, number> = { Broward: 1, "Palm Beach": 2, "Miami-Dade": 3, "Tri-County": 4 };
    return [...list].sort((a, b) => {
      if (sortMode === "az") return a.Name.localeCompare(b.Name);
      if (sortMode === "phone") {
        const pa = a.Phone ? 0 : 1;
        const pb = b.Phone ? 0 : 1;
        if (pa !== pb) return pa - pb;
        return a.Name.localeCompare(b.Name);
      }
      if (sortMode === "vetted") {
        const va = (a.Rating ? 0 : 1) + (a.Phone ? 0 : 1);
        const vb = (b.Rating ? 0 : 1) + (b.Phone ? 0 : 1);
        if (va !== vb) return va - vb;
        return a.Name.localeCompare(b.Name);
      }
      const ca = countyRank[a.County] || 5;
      const cb = countyRank[b.County] || 5;
      if (ca !== cb) return ca - cb;
      const pa = a.Phone ? 0 : 1;
      const pb = b.Phone ? 0 : 1;
      if (pa !== pb) return pa - pb;
      return a.Name.localeCompare(b.Name);
    });
  }, [allVendors, selectedCategory, countyFilter, onlyVetted, onlyRedFlags, search, sortMode]);

  const filteredCrews = useMemo(() => {
    return CREWS.filter((c) => {
      if (crewCounty !== "All" && c.County !== crewCounty) return false;
      if (crewSearch.trim()) {
        const q = crewSearch.toLowerCase();
        return `${c.Name} ${c.Role} ${c.County} ${c.Phone || ""} ${c.Credits} ${c.Union || ""}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [crewCounty, crewSearch]);

  const selectVendor = (v: Vendor) => {
    setActiveVendor(v);
    setVNoteDraft(vendorNotes[v.Name] ?? v.Notes ?? "");
    setMNotes("");
    if (!isDesktop) setMobileModalOpen(true);
  };

  const addNewVendor = () => {
    if (!nvName.trim()) {
      notify("Enter a vendor name first.");
      return;
    }
    const created: Vendor = {
      Category: nvCat,
      County: nvCounty,
      Rebate: nvCounty === "Broward" ? "Yes (Broward Eligible)" : "Outside Broward",
      Name: nvName.trim(),
      City: nvCity.trim() || nvCounty,
      Owner: nvOwner.trim() || undefined,
      Phone: nvPhone.trim() || undefined,
      Email: nvEmail.trim() || undefined,
      Website: nvWebsite.trim(),
      Specialty: nvSpecialty.trim() || `${nvCat} services in ${nvCounty}.`,
      Rating: "Added by Executive Team",
    };
    const next = [created, ...customVendors];
    setCustomVendors(next);
    persistLocal(meetings, events, feed, gazette, vendorNotes, next);
    setNvName("");
    setNvPhone("");
    setNvOwner("");
    setNvEmail("");
    setNvWebsite("");
    setNvSpecialty("");
    setShowAddVendorModal(false);
    selectVendor(created);
    notify(`Added ${created.Name} to ${created.Category}`);
  };

  const exportCsv = () => {
    const rows = [
      ["Department", "County", "Broward Rebate", "Vendor", "City", "Owner", "Phone", "Email", "Website", "Rating", "Red Flags", "Deal Angle"],
      ...filteredVendors.map((v) => [
        v.Category,
        v.County,
        v.Rebate,
        v.Name,
        v.City,
        v.Owner || "",
        v.Phone || "",
        v.Email || "",
        v.Website || "",
        v.Rating || "",
        v.RedFlags || "",
        v.DealAngle || "",
      ]),
    ];
    const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `FilmWorks_Vendors_${countyFilter}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Exported ${filteredVendors.length} vendors to CSV`);
  };

  const saveVendorNote = async () => {
    if (!activeVendor) return;
    const next = { ...vendorNotes, [activeVendor.Name]: vNoteDraft };
    setVendorNotes(next);
    persistLocal(meetings, events, feed, gazette, next, customVendors);
    const sb = getSupabase();
    if (sb) {
      await sb.from("vendor_notes").upsert({
        vendor_name: activeVendor.Name,
        private_notes: vNoteDraft,
        updated_by: userEmail || "Executive",
        updated_at: new Date().toISOString(),
      });
    }
    notify("Saved private executive note");
  };

  const bookMeeting = async () => {
    if (!activeVendor) return;
    const newItem: MeetingItem = {
      id: "m-" + Date.now(),
      vendor_name: activeVendor.Name,
      department: activeVendor.Category,
      exec_host: mExec || "Leadership",
      meeting_date: mDate,
      meeting_time: mTime,
      format: mFormat,
      status: "Scheduled",
      notes: mNotes || "Introductory FilmWorks Fort Lauderdale vendor discussion.",
    };
    const next = [newItem, ...meetings];
    setMeetings(next);
    persistLocal(next, events, feed, gazette, vendorNotes, customVendors);
    const sb = getSupabase();
    if (sb) {
      await sb.from("meetings").insert({
        vendor_name: newItem.vendor_name,
        department: newItem.department,
        exec_host: newItem.exec_host,
        meeting_date: newItem.meeting_date,
        meeting_time: newItem.meeting_time,
        format: newItem.format,
        status: newItem.status,
        notes: newItem.notes,
        created_by: userEmail,
      });
    }
    setMobileModalOpen(false);
    setTab("meetings");
    notify("Saved meeting to Shared Calendar");
  };

  const deleteMeeting = async (id: string) => {
    const next = meetings.filter((m) => m.id !== id);
    setMeetings(next);
    persistLocal(next, events, feed, gazette, vendorNotes, customVendors);
    const sb = getSupabase();
    if (sb && !id.startsWith("m-")) {
      await sb.from("meetings").delete().eq("id", id);
    }
    notify("Meeting removed");
  };

  const pitchToGazette = async (category: string, title: string, angle: string) => {
    const code = `SG-0${16 + gazette.length}`;
    const item: GazetteItem = {
      id: "g-" + Date.now(),
      story_code: code,
      status: "Idea (From App)",
      category,
      title,
      angle,
    };
    const next = [item, ...gazette];
    setGazette(next);
    persistLocal(meetings, events, feed, next, vendorNotes, customVendors);
    const sb = getSupabase();
    if (sb) {
      await sb.from("gazette_pitches").insert({
        story_code: code,
        status: item.status,
        category: item.category,
        title: item.title,
        angle: item.angle,
        owner: userEmail,
      });
    }
    fetch("/api/gazette-pitch", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(item),
    }).catch(() => {});
    notify("Pitched to Sundaze Gazette Newsroom");
  };

  const saveNewEvent = async (alsoPitch: boolean) => {
    if (!evTitle.trim()) {
      notify("Enter an event title first.");
      return;
    }
    const item: EventItem = {
      id: "e-" + Date.now(),
      title: evTitle.trim(),
      county: evCounty,
      event_type: evType,
      event_date: evDate,
      event_time: evTime,
      venue: evVenue.trim() || "South Florida",
      notes: evNotes.trim() || "Added via FilmWorks Ops.",
      rsvp_emails: [userEmail || "Brian D'Antoni"],
    };
    const next = [item, ...events];
    setEvents(next);
    persistLocal(meetings, next, feed, gazette, vendorNotes, customVendors);
    const sb = getSupabase();
    if (sb) {
      await sb.from("events").insert({
        title: item.title,
        county: item.county,
        event_type: item.event_type,
        event_date: item.event_date,
        event_time: item.event_time,
        venue: item.venue,
        notes: item.notes,
        rsvp_emails: item.rsvp_emails,
        created_by: userEmail,
      });
    }
    if (alsoPitch) {
      await pitchToGazette("Events", `${item.title} (${item.county})`, `${item.event_date} at ${item.venue} — ${item.notes}`);
    }
    setEvTitle("");
    setEvVenue("");
    setEvNotes("");
    setShowEventModal(false);
    notify(alsoPitch ? "Event saved & pitched to Gazette" : "Event added");
  };

  const deleteEvent = async (id: string) => {
    const next = events.filter((e) => e.id !== id);
    setEvents(next);
    persistLocal(meetings, next, feed, gazette, vendorNotes, customVendors);
    const sb = getSupabase();
    if (sb && !id.startsWith("e-")) {
      await sb.from("events").delete().eq("id", id);
    }
    notify("Event removed");
  };

  const toggleEventRsvp = async (ev: EventItem) => {
    const me = userEmail || "Brian D'Antoni";
    const exists = ev.rsvp_emails.includes(me);
    const updatedRsvp = exists ? ev.rsvp_emails.filter((x) => x !== me) : [...ev.rsvp_emails, me];
    const next = events.map((e) => (e.id === ev.id ? { ...e, rsvp_emails: updatedRsvp } : e));
    setEvents(next);
    persistLocal(meetings, next, feed, gazette, vendorNotes, customVendors);
    const sb = getSupabase();
    if (sb && !ev.id.startsWith("e-")) {
      await sb.from("events").update({ rsvp_emails: updatedRsvp }).eq("id", ev.id);
    }
    notify(exists ? "Removed RSVP" : "Marked Going");
  };

  const submitFieldLog = async (alsoPitch: boolean) => {
    if (!logTitle.trim()) {
      notify("Enter a headline first.");
      return;
    }
    const item: FeedItem = {
      id: "f-" + Date.now(),
      category: logCat,
      source_label: `Team Update · ${new Date().toLocaleDateString("en-US")}`,
      title: logTitle.trim(),
      summary: logBody.trim() || "Logged by FilmWorks executive team.",
    };
    const next = [item, ...feed];
    setFeed(next);
    persistLocal(meetings, events, next, gazette, vendorNotes, customVendors);
    const sb = getSupabase();
    if (sb) {
      await sb.from("daily_briefings").insert({
        category: item.category,
        title: item.title,
        summary: item.summary,
        source_label: item.source_label,
        created_by: userEmail,
      });
    }
    if (alsoPitch) await pitchToGazette(item.category, item.title, item.summary);
    setLogTitle("");
    setLogBody("");
    setShowLogModal(false);
    notify(alsoPitch ? "Posted to Feed & Sundaze Gazette" : "Posted to Intelligence Feed");
  };

  const cycleGazetteStatus = async (item: GazetteItem) => {
    const order = ["Idea", "Researching", "Ready to Draft", "Published on SundazeGazette.com"];
    const nextStatus = order[(order.indexOf(item.status) + 1) % order.length];
    const next = gazette.map((g) => (g.id === item.id ? { ...g, status: nextStatus } : g));
    setGazette(next);
    persistLocal(meetings, events, feed, next, vendorNotes, customVendors);
    const sb = getSupabase();
    if (sb && !item.id.startsWith("sg-") && !item.id.startsWith("g-")) {
      await sb.from("gazette_pitches").update({ status: nextStatus }).eq("id", item.id);
    }
    notify(`Status → ${nextStatus}`);
  };

  // Invite-only gate when Supabase Auth is configured
  if (isSupabaseConfigured && !authChecked) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center bg-[#0b1120] text-slate-300 text-sm">
        Verifying FilmWorks executive access…
      </div>
    );
  }

  if (isSupabaseConfigured && (!userEmail || !authorized)) {
    return (
      <div className="min-h-[100dvh] flex items-center justify-center p-6 bg-gradient-to-b from-[#131f38] to-[#070c18]">
        <div className="w-full max-w-sm rounded-2xl bg-[#111827] border border-slate-700/60 p-6 text-center shadow-2xl">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-sky-400 to-teal-400 text-xl font-black text-slate-950">
            FW
          </div>
          <h1 className="text-xl font-extrabold text-white">FilmWorks FTL Ops</h1>
          <p className="mt-1 text-xs text-slate-400">
            Authorized FilmWorks Fort Lauderdale leadership portal.
          </p>
          {userEmail && !authorized ? (
            <div className="mt-4 rounded-xl bg-rose-500/15 border border-rose-500/30 p-3 text-xs text-rose-200">
              <strong>{userEmail}</strong> is not on the executive allowlist.
              <button onClick={handleSignOut} className="mt-3 w-full rounded-lg bg-slate-800 py-2 font-bold text-white">
                Sign out
              </button>
            </div>
          ) : magicLinkSent ? (
            <div className="mt-5 rounded-xl border border-teal-500/40 bg-teal-500/15 p-4 text-xs text-teal-200">
              <strong className="block text-sm text-white mb-1">Check your email</strong>
              We sent a 1-click sign-in link to <strong>{loginEmail}</strong>.
            </div>
          ) : (
            <form onSubmit={handleMagicLinkSignIn} className="mt-5 space-y-2.5 text-left">
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="Executive email (e.g., brian@rocksoup.tv)"
                className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-sm text-white placeholder-slate-400 outline-none focus:border-sky-400"
              />
              {authError && <div className="text-xs text-rose-300">{authError}</div>}
              <button type="submit" className="w-full rounded-xl bg-gradient-to-r from-sky-400 to-teal-400 py-3 text-sm font-extrabold text-slate-950 shadow-lg">
                Send 1-Click Login Link
              </button>
              <button type="button" onClick={handleGoogleSignIn} className="w-full rounded-xl border border-slate-700 bg-slate-800/80 py-2.5 text-xs font-bold text-slate-200">
                Or sign in with Google
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  const browardCount = allVendors.filter((v) => v.County === "Broward").length;
  const pbCount = allVendors.filter((v) => v.County === "Palm Beach").length;
  const dadeCount = allVendors.filter((v) => v.County === "Miami-Dade").length;
  const phoneCount = allVendors.filter((v) => Boolean(v.Phone)).length;
  const vettedCount = allVendors.filter((v) => Boolean(v.Phone || v.Rating)).length;
  const redFlagCount = allVendors.filter(hasWarningFlag).length;

  const navItems: { k: TabKey; label: string; shortLabel: string; badge?: number; Icon: React.ComponentType<{ className?: string }> }[] = [
    { k: "vendors", label: "Vendors", shortLabel: "Vendors", badge: allVendors.length, Icon: Clapperboard },
    { k: "crews", label: "Crews", shortLabel: "Crews", badge: CREWS.length, Icon: Users },
    { k: "events", label: "Events", shortLabel: "Events", badge: events.length || undefined, Icon: Ticket },
    { k: "meetings", label: "Meetings", shortLabel: "Meetings", badge: meetings.length || undefined, Icon: Calendar },
    { k: "feed", label: "Intel & Tax", shortLabel: "Intel", badge: feed.length, Icon: Newspaper },
    { k: "gazette", label: "Sundaze Gazette", shortLabel: "Gazette", badge: gazette.length, Icon: Compass },
    { k: "map", label: "Wingate & Police", shortLabel: "Wingate", Icon: MapPin },
  ];

  // Shared Vendor Detail Dossier (used in Desktop Right Panel, Tablet Wide Drawer, and Phone/Flip Sheet)
  const renderVendorDetail = (v: Vendor, isModal: boolean) => {
    const telHref = firstPhoneHref(v.Phone);
    const hasRedFlag = hasWarningFlag(v);
    const mapDest = v.Address || `${v.Name}, ${v.City}`;
    return (
      <div className="break-words">
        <div className="mb-3 flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap gap-1.5">
              <span className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold ${countyBadgeClass(v.County)}`}>
                {v.County} · {v.Rebate}
              </span>
              {v.Rating && (
                <span className="flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/30 px-2.5 py-0.5 text-[10px] font-bold text-amber-300">
                  <Star className="h-3 w-3 shrink-0" /> {v.Rating}
                </span>
              )}
            </div>
            <h2 className="mt-1.5 text-lg font-extrabold text-white leading-snug">{v.Name}</h2>
            <p className="text-xs text-slate-400">
              📍 {v.Address || v.City} · {v.Category}
            </p>
            {v.Owner && <p className="mt-0.5 text-xs text-sky-300 font-semibold">👤 {v.Owner}</p>}
            {v.Email && <p className="mt-0.5 text-xs text-slate-300">✉️ {v.Email}</p>}
          </div>
          {isModal && (
            <button
              onClick={() => setMobileModalOpen(false)}
              className="shrink-0 rounded-full bg-slate-800 p-2 text-slate-200 hover:bg-slate-700"
              aria-label="Close"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>

        <p className="mb-3 text-xs leading-relaxed text-slate-200">{v.Specialty}</p>

        {v.RedFlags && (
          <div
            className={`mb-3 rounded-xl p-3 text-xs border ${
              hasRedFlag
                ? "bg-rose-500/15 border-rose-500/40 text-rose-200"
                : "bg-slate-800/80 border-slate-700 text-slate-300"
            }`}
          >
            <div className="flex items-center gap-1.5 font-bold mb-1">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              {hasRedFlag ? "⚠️ Red Flag / Caution Audit" : "Review & Verification Notes"}
            </div>
            {v.RedFlags}
          </div>
        )}

        {v.DealAngle && (
          <div className="mb-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 p-3 text-xs text-emerald-200">
            <strong className="block text-emerald-300 mb-0.5">🤝 FilmWorks Deal / Call Pitch</strong>
            {v.DealAngle}
          </div>
        )}

        <div className="mb-4 grid grid-cols-2 gap-2">
          {telHref && (
            <a
              href={telHref}
              className="col-span-2 flex min-h-[44px] items-center justify-center gap-1.5 rounded-xl bg-emerald-400 px-3 py-2.5 text-xs font-extrabold text-slate-950 shadow"
            >
              <Phone className="h-4 w-4 shrink-0" /> Call {v.Phone}
            </a>
          )}
          {v.Website && (
            <a
              href={v.Website}
              target="_blank"
              rel="noreferrer"
              className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl bg-sky-400 px-3 py-2 text-xs font-extrabold text-slate-950"
            >
              <ExternalLink className="h-3.5 w-3.5 shrink-0" /> Website
            </a>
          )}
          <a
            href={wingateDirectionsUrl(mapDest)}
            target="_blank"
            rel="noreferrer"
            className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200"
          >
            <Navigation className="h-3.5 w-3.5 shrink-0 text-sky-400" /> Wingate Drive
          </a>
          <a
            href={`mailto:${v.Email && v.Email.includes("@") ? v.Email.split(" ")[0] : ""}?subject=${encodeURIComponent(
              `FilmWorks Fort Lauderdale (Wingate Studio Campus) — ${v.Category} Partnership Inquiry`
            )}&body=${encodeURIComponent(
              `Hi ${v.Owner || v.Name} team,\n\nI'm reaching out from the leadership team behind FilmWorks Fort Lauderdale (our 132,000+ SF production studio & AI content campus at the Wingate site).\n\nWe're building our preferred South Florida ${v.Category} roster and would love to schedule a brief intro call.\n\nBest regards,\nFilmWorks Fort Lauderdale Leadership`
            )}`}
            className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-teal-500/40 bg-teal-500/15 px-3 py-2 text-xs font-bold text-teal-300"
          >
            <Mail className="h-3.5 w-3.5 shrink-0" /> Email Vendor
          </a>
          <button
            onClick={() =>
              shareItem(
                `${v.Name} (${v.County})`,
                `${v.Category} · ${v.Phone || v.City} · ${v.Rebate} — ${v.Specialty}`,
                v.Website
              )
            }
            className="flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200"
          >
            <Share2 className="h-3.5 w-3.5 shrink-0" /> Share
          </button>
          <a
            href={execMailto(
              `Vendor: ${v.Name} (${v.County})`,
              `Vendor: ${v.Name}\nDepartment: ${v.Category}\nCounty: ${v.County} (${v.Rebate})\nContact: ${v.Owner || "N/A"}\nPhone: ${v.Phone || "See website"}\nRating: ${v.Rating || "Pending"}\nServices: ${v.Specialty}\nDeal Pitch: ${v.DealAngle || ""}\nWebsite: ${v.Website}`
            )}
            className="col-span-2 flex min-h-[40px] items-center justify-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300"
          >
            📤 Email This Vendor to Exec Team
          </a>
        </div>

        {!isModal && (
          <a
            href={wingateDirectionsUrl(mapDest)}
            target="_blank"
            rel="noreferrer"
            className="no-print mb-4 block overflow-hidden rounded-2xl border border-sky-500/30 bg-slate-900"
          >
            <iframe
              title={`Drive time from Wingate to ${v.Name}`}
              className="pointer-events-none h-40 w-full bg-slate-900"
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              src={`https://maps.google.com/maps?saddr=${encodeURIComponent(
                WINGATE_ORIGIN
              )}&daddr=${encodeURIComponent(mapDest + ", Florida")}&z=11&output=embed`}
            />
            <div className="flex items-center justify-between gap-2 px-3 py-2 text-[11px] font-bold text-sky-300">
              <span>Drive time from Wingate · 1300 NW 31st Ave</span>
              <span className="shrink-0">Open Maps</span>
            </div>
          </a>
        )}

        <div className="mb-4 rounded-2xl border border-sky-500/30 bg-sky-500/10 p-3.5">
          <div className="mb-2 text-xs font-extrabold text-sky-300">📅 SCHEDULE REAL MEETING</div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400">Host</label>
              <input value={mExec} onChange={(e) => setMExec(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs text-white" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400">Format</label>
              <select value={mFormat} onChange={(e) => setMFormat(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs text-white">
                <option>Zoom / Video Call</option>
                <option>Phone Call</option>
                <option>Wingate Campus Tour</option>
                <option>In-Person Lunch</option>
              </select>
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400">Date</label>
              <input type="date" value={mDate} onChange={(e) => setMDate(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs text-white" />
            </div>
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400">Time</label>
              <input type="time" value={mTime} onChange={(e) => setMTime(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs text-white" />
            </div>
          </div>
          <input value={mNotes} onChange={(e) => setMNotes(e.target.value)} placeholder="Agenda / deal terms…" className="mt-2 w-full rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-2 text-xs text-white" />
          <button onClick={bookMeeting} className="mt-2.5 min-h-[42px] w-full rounded-xl bg-gradient-to-r from-sky-400 to-teal-400 py-2.5 text-xs font-extrabold text-slate-950">
            Save Meeting to Calendar
          </button>
        </div>

        <label className="text-[10px] font-bold uppercase text-slate-400">Private Leadership Notes</label>
        <textarea rows={2} value={vNoteDraft} onChange={(e) => setVNoteDraft(e.target.value)} className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-800 p-2.5 text-xs text-white" placeholder="Negotiated rate, callback notes, or contact feedback…" />
        <button onClick={saveVendorNote} className="mt-2 min-h-[40px] w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200 hover:border-sky-400">
          💾 Save Private Note
        </button>
      </div>
    );
  };

  // Wrapper sizing for manual device mode switcher
  const shellConstraint =
    deviceMode === "flip"
      ? "mx-auto max-w-[344px] border-x border-slate-700 shadow-2xl"
      : deviceMode === "phone"
      ? "mx-auto max-w-[430px] border-x border-slate-700 shadow-2xl"
      : deviceMode === "tablet"
      ? "mx-auto max-w-[960px] border-x border-slate-700 shadow-2xl"
      : "w-full";

  const showingFilteredVendorList =
    showAllList ||
    Boolean(selectedCategory) ||
    Boolean(search.trim()) ||
    countyFilter !== "All" ||
    onlyVetted ||
    onlyRedFlags;

  return (
    <div className={`min-h-[100dvh] bg-[#0b1120] text-slate-50 ${shellConstraint}`}>
      {/* TOP BAR */}
      <header className="sticky top-0 z-30 border-b border-slate-800 bg-[#0d162a]/95 backdrop-blur-md">
        <div className={`mx-auto flex items-center justify-between gap-2 md:flex-wrap ${isFlip ? "px-2.5 py-2" : "px-4 py-3"} ${isDesktop ? "max-w-[1920px]" : ""}`}>
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <div className={`shrink-0 flex items-center justify-center rounded-xl bg-gradient-to-br from-sky-400 to-teal-400 font-black text-slate-950 ${isFlip ? "h-8 w-8 text-xs" : "h-9 w-9 text-sm"}`}>
              FW
            </div>
            <div className="min-w-0">
              <h1 className={`truncate font-extrabold tracking-tight text-white ${isFlip ? "text-xs" : "text-sm sm:text-base"}`}>
                {isFlip ? "FilmWorks FTL" : "FilmWorks FTL Ops"}
              </h1>
              {!isFlip && (
                <p className="truncate text-[11px] text-slate-400">
                  Wingate Campus · {allVendors.length} Vendors · {CREWS.length} Crews · {phoneCount} Direct Phones
                </p>
              )}
            </div>
          </div>

          {/* Device Mode Switcher (Desktop & Tablet) */}
          <div className="hidden md:flex items-center gap-1 rounded-xl border border-slate-700/80 bg-slate-900/90 p-1">
            {(
              [
                { k: "auto", label: "Auto" },
                { k: "desktop", label: "Desktop" },
                { k: "tablet", label: "Tablet" },
                { k: "phone", label: "Phone" },
                { k: "flip", label: "Flip" },
              ] as const
            ).map(({ k, label }) => (
              <button
                key={k}
                onClick={() => setDeviceMode(k)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                  deviceMode === k ? "bg-sky-400 text-slate-950" : "text-slate-400 hover:text-white"
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
            {(isDesktop || isTablet) && (
              <>
                <button
                  onClick={() => setShowAddVendorModal(true)}
                  className="flex items-center gap-1 rounded-lg bg-sky-400 px-2.5 py-1.5 text-xs font-extrabold text-slate-950"
                >
                  <Plus className="h-3.5 w-3.5" /> Add Vendor
                </button>
                <a href={MASTER_SHEET_URL} target="_blank" rel="noreferrer" className="flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1.5 text-xs font-bold text-emerald-300">
                  Google Sheet <ExternalLink className="h-3 w-3" />
                </a>
              </>
            )}
            {isDesktop && (
              <>
                <button onClick={exportCsv} className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:border-sky-400">
                  <Download className="h-3.5 w-3.5" /> CSV
                </button>
                <button onClick={() => window.print()} className="flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-xs font-bold text-slate-200 hover:border-sky-400">
                  <Printer className="h-3.5 w-3.5" /> Print
                </button>
              </>
            )}
            <button
              onClick={() => shareItem("FilmWorks FTL Ops", `South Florida FilmWorks Directory (${allVendors.length} Vendors & ${CREWS.length} Crews).`)}
              className={`flex items-center gap-1 rounded-lg border border-teal-500/40 bg-teal-500/15 font-bold text-teal-300 ${isFlip ? "px-2.5 py-1.5 text-[11px]" : "px-2.5 py-1.5 text-xs"}`}
            >
              <Share2 className="h-3.5 w-3.5" /> {!isFlip && "Share"}
            </button>
            {isSupabaseConfigured && (
              <button onClick={handleSignOut} title="Sign Out" className="rounded-lg border border-slate-700 bg-slate-800 p-1.5 text-slate-300">
                <LogOut className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {/* Tablet Top Navigation Bar */}
        {isTablet && (
          <div className="no-scrollbar scroll-x flex gap-1.5 border-t border-slate-800/80 px-4 py-2">
            {navItems.map(({ k, label, badge, Icon }) => (
              <button
                key={k}
                onClick={() => setTab(k)}
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-xs font-bold transition ${
                  tab === k ? "bg-sky-400 text-slate-950" : "bg-slate-800/80 text-slate-300 hover:bg-slate-800"
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
                {badge !== undefined && <span className="opacity-75">({badge})</span>}
              </button>
            ))}
          </div>
        )}
      </header>

      {/* MAIN BODY: Full Widescreen 3-Pane Desktop vs Tablet vs Samsung Phone & Flip Phone */}
      <div className={`mx-auto flex ${isDesktop ? "max-w-[1920px]" : ""} ${isMobileShell ? "pb-28" : "pb-10"}`}>
        {/* DESKTOP LEFT COMMAND RAIL */}
        {isDesktop && (
          <aside className="sticky top-16 h-[calc(100dvh-4rem)] w-56 shrink-0 overflow-y-auto border-r border-slate-800 bg-[#0d1527] p-4 xl:w-60">
            <div className="mb-2 text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
              Command Center
            </div>
            <div className="space-y-1">
              {navItems.map(({ k, label, badge, Icon }) => (
                <button
                  key={k}
                  onClick={() => setTab(k)}
                  className={`flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-xs font-bold transition ${
                    tab === k
                      ? "bg-gradient-to-r from-sky-500/20 to-teal-500/20 text-sky-300 border border-sky-500/40"
                      : "text-slate-300 hover:bg-slate-800/70"
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="h-4 w-4" /> {label}
                  </span>
                  {badge !== undefined && (
                    <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[10px] text-slate-300">{badge}</span>
                  )}
                </button>
              ))}
            </div>

            {/* Instant Department Jump Rail on Desktop */}
            <div className="mt-5 mb-2 flex items-center justify-between">
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                14 Departments
              </span>
              {selectedCategory && (
                <button
                  onClick={() => {
                    setTab("vendors");
                    setSelectedCategory(null);
                  }}
                  className="text-[10px] font-bold text-sky-400 hover:underline"
                >
                  Show All
                </button>
              )}
            </div>
            <div className="space-y-0.5">
              {allCategories.map((cat) => {
                const count = allVendors.filter((v) => v.Category === cat).length;
                const active = tab === "vendors" && selectedCategory === cat;
                return (
                  <button
                    key={cat}
                    onClick={() => {
                      setTab("vendors");
                      setSelectedCategory(cat);
                    }}
                    className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-[11px] font-semibold transition ${
                      active ? "bg-sky-400/20 text-sky-300" : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-200"
                    }`}
                  >
                    <span className="truncate">
                      {CAT_ICONS[cat] || "🎬"} {cat}
                    </span>
                    <span className="ml-2 text-[10px] text-slate-500">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3">
              <div className="text-[10px] font-extrabold uppercase text-emerald-300">Broward Rebate Stack</div>
              <div className="mt-1 text-lg font-black text-white">20% – 30%</div>
              <p className="mt-1 text-[11px] leading-snug text-emerald-200/90">
                {browardCount} Broward vendors tagged for local spend qualification.
              </p>
            </div>

            <div className="mt-4 space-y-1.5">
              <a href={MASTER_SHEET_URL} target="_blank" rel="noreferrer" className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:border-sky-400/50">
                Master Google Sheet <ExternalLink className="h-3.5 w-3.5 text-sky-400" />
              </a>
              <a href={SUNDAZE_SHEET_URL} target="_blank" rel="noreferrer" className="flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-900 px-3 py-2 text-xs font-bold text-slate-200 hover:border-amber-400/50">
                Sundaze Newsroom <ExternalLink className="h-3.5 w-3.5 text-amber-400" />
              </a>
            </div>
          </aside>
        )}

        {/* CENTER WORKSPACE */}
        <main className={`min-w-0 flex-1 ${isFlip ? "px-2 py-2.5" : isDesktop ? "p-6" : isTablet ? "p-5" : "px-3.5 py-3.5"}`}>
          {/* TAB 1: VENDORS */}
          {tab === "vendors" && (
            <div>
              {/* Widescreen Desktop & Tablet Executive KPI Strip */}
              {(isDesktop || isTablet) && (
                <div className={`mb-5 grid gap-3 ${isDesktop ? "grid-cols-6" : "grid-cols-3"}`}>
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
                    <div className="text-[10px] font-bold uppercase text-slate-400">Total Vendors</div>
                    <div className="mt-1 text-2xl font-black text-white">{allVendors.length}</div>
                    <div className="text-[11px] text-slate-400">{allCategories.length} departments</div>
                  </div>
                  <div className="rounded-2xl border border-emerald-500/30 bg-emerald-500/10 p-3.5">
                    <div className="text-[10px] font-bold uppercase text-emerald-300">Broward Priority</div>
                    <div className="mt-1 text-2xl font-black text-emerald-300">{browardCount}</div>
                    <div className="text-[11px] text-emerald-200/80">20%–30% rebate pool</div>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
                    <div className="text-[10px] font-bold uppercase text-sky-300">Direct Phones</div>
                    <div className="mt-1 text-2xl font-black text-sky-300">{phoneCount}</div>
                    <div className="text-[11px] text-slate-400">Ready to dial</div>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
                    <div className="text-[10px] font-bold uppercase text-amber-300">Vetted Profiles</div>
                    <div className="mt-1 text-2xl font-black text-amber-300">{vettedCount}</div>
                    <div className="text-[11px] text-slate-400">Ratings &amp; credits</div>
                  </div>
                  <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-3.5">
                    <div className="text-[10px] font-bold uppercase text-rose-300">Red Flags Watch</div>
                    <div className="mt-1 text-2xl font-black text-rose-300">{redFlagCount}</div>
                    <div className="text-[11px] text-rose-200/80">Check before booking</div>
                  </div>
                  <div className="rounded-2xl border border-slate-800 bg-slate-900/90 p-3.5">
                    <div className="text-[10px] font-bold uppercase text-teal-300">Crews Listed</div>
                    <div className="mt-1 text-2xl font-black text-teal-300">{CREWS.length}</div>
                    <div className="text-[11px] text-slate-400">Tri-county rosters</div>
                  </div>
                </div>
              )}

              {/* Search + Sort + View Controls */}
              <div className={`mb-3 flex gap-2 ${isFlip ? "flex-col" : "flex-wrap items-center justify-between"}`}>
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder={
                      isFlip
                        ? `Search ${allVendors.length} vendors…`
                        : `Search ${allVendors.length} vendors by company, owner, phone, city, specialty, rating…`
                    }
                    className="w-full min-h-[42px] rounded-xl border border-slate-700/80 bg-slate-800/90 py-2 pl-9 pr-3 text-xs sm:text-sm text-white placeholder-slate-400 outline-none focus:border-sky-400"
                  />
                </div>

                {(isDesktop || isTablet) && (
                  <div className="flex flex-wrap items-center gap-1.5">
                    <div className="flex items-center gap-1 rounded-xl border border-slate-700 bg-slate-800 px-2.5 py-1.5">
                      <ArrowUpDown className="h-3.5 w-3.5 text-slate-400" />
                      <select
                        value={sortMode}
                        onChange={(e) => setSortMode(e.target.value as SortMode)}
                        className="bg-transparent text-xs font-bold text-slate-200 outline-none"
                      >
                        <option value="broward" className="bg-slate-900">Sort: Broward First</option>
                        <option value="phone" className="bg-slate-900">Sort: Direct Phone First</option>
                        <option value="vetted" className="bg-slate-900">Sort: Deep Vetted First</option>
                        <option value="az" className="bg-slate-900">Sort: A – Z</option>
                      </select>
                    </div>
                    <button
                      onClick={() => {
                        setViewStyle("table");
                        setShowAllList(true);
                      }}
                      className={`flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold border ${
                        viewStyle === "table" && showingFilteredVendorList ? "bg-sky-400 text-slate-950 border-sky-400" : "bg-slate-800 text-slate-300 border-slate-700"
                      }`}
                    >
                      <Table2 className="h-3.5 w-3.5" /> Full Table
                    </button>
                    <button
                      onClick={() => setViewStyle("cards")}
                      className={`flex items-center gap-1 rounded-xl px-3 py-2 text-xs font-bold border ${
                        viewStyle === "cards" ? "bg-sky-400 text-slate-950 border-sky-400" : "bg-slate-800 text-slate-300 border-slate-700"
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" /> Cards
                    </button>
                  </div>
                )}
              </div>

              {/* Filter Pills */}
              <div className="no-scrollbar scroll-x mb-4 flex gap-1.5 pb-1">
                {[
                  { key: "All", label: `All (${allVendors.length})` },
                  { key: "Broward", label: `🟢 Broward (${browardCount})` },
                  { key: "Palm Beach", label: `🔵 Palm Beach (${pbCount})` },
                  { key: "Miami-Dade", label: `🟠 Miami-Dade (${dadeCount})` },
                  { key: "Rebate", label: "💰 Broward Rebate" },
                ].map((p) => (
                  <button
                    key={p.key}
                    onClick={() => setCountyFilter(p.key)}
                    className={`shrink-0 rounded-full border font-bold ${isMobileShell ? "min-h-[40px] px-3 py-2 text-[11px]" : "px-3 py-1.5 text-xs"} ${
                      countyFilter === p.key
                        ? "bg-sky-400 text-slate-950 border-sky-400"
                        : "bg-slate-800 text-slate-300 border-slate-700"
                    }`}
                  >
                    {p.label}
                  </button>
                ))}
                <button
                  onClick={() => setOnlyVetted(!onlyVetted)}
                  className={`shrink-0 rounded-full border font-bold ${isMobileShell ? "min-h-[40px] px-3 py-2 text-[11px]" : "px-3 py-1.5 text-xs"} ${
                    onlyVetted
                      ? "bg-emerald-400 text-slate-950 border-emerald-400"
                      : "bg-slate-800 text-emerald-300 border-emerald-500/40"
                  }`}
                >
                  ⭐ Phones &amp; Vetted ({vettedCount})
                </button>
                <button
                  onClick={() => setOnlyRedFlags(!onlyRedFlags)}
                  className={`shrink-0 rounded-full border font-bold ${isMobileShell ? "min-h-[40px] px-3 py-2 text-[11px]" : "px-3 py-1.5 text-xs"} ${
                    onlyRedFlags
                      ? "bg-rose-400 text-slate-950 border-rose-400"
                      : "bg-slate-800 text-rose-300 border-rose-500/40"
                  }`}
                >
                  ⚠️ Red Flags ({redFlagCount})
                </button>
              </div>

              {/* PAGE 1: DEPARTMENT DIRECTORY HUB */}
              {!showingFilteredVendorList ? (
                <>
                  {isMobileShell && (
                    <div className={`mb-4 grid gap-2 ${isFlip ? "grid-cols-2" : "grid-cols-2 min-[520px]:grid-cols-4"}`}>
                      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 text-center">
                        <div className="text-lg font-extrabold text-white">{allCategories.length}</div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">Depts</div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 text-center">
                        <div className="text-lg font-extrabold text-white">{allVendors.length}</div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">Vendors</div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 text-center">
                        <div className="text-lg font-extrabold text-emerald-400">{browardCount}</div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">Broward</div>
                      </div>
                      <div className="rounded-xl border border-slate-800 bg-slate-900/90 p-2.5 text-center">
                        <div className="text-lg font-extrabold text-sky-300">{phoneCount}</div>
                        <div className="text-[10px] font-bold uppercase text-slate-400">Phones</div>
                      </div>
                    </div>
                  )}

                  <div className="mb-2.5 flex items-center justify-between">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                      Select Any Movie Department ({allCategories.length})
                    </span>
                    {(isDesktop || isTablet) && (
                      <button
                        onClick={() => setCountyFilter("Broward")}
                        className="text-xs font-bold text-sky-400 hover:underline"
                      >
                        Open All Broward Vendors in Table →
                      </button>
                    )}
                  </div>

                  <div className={`grid gap-2.5 ${isFlip ? "grid-cols-1" : isDesktop ? "grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4" : isTablet ? "grid-cols-2 lg:grid-cols-3" : "grid-cols-2"}`}>
                    {allCategories.map((cat) => {
                      const list = allVendors.filter((v) => v.Category === cat);
                      const br = list.filter((v) => v.County === "Broward").length;
                      const ph = list.filter((v) => Boolean(v.Phone)).length;
                      return (
                        <button
                          key={cat}
                          onClick={() => setSelectedCategory(cat)}
                          className={`rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-800/80 to-slate-900 text-left transition hover:border-sky-400/70 ${
                            isFlip ? "min-h-[60px] p-3.5 flex items-center justify-between gap-2" : "p-4"
                          }`}
                        >
                          <div className="min-w-0">
                            <div className={isFlip ? "text-lg inline mr-2" : "mb-1.5 text-2xl"}>{CAT_ICONS[cat] || "🎬"}</div>
                            <span className="text-sm font-bold text-white break-words">{cat}</span>
                          </div>
                          <div className={`${isFlip ? "text-right shrink-0" : "mt-2.5 flex items-center justify-between"} text-[11px] text-slate-400`}>
                            <span className="font-semibold text-slate-300">{list.length} vendors</span>
                            <div className={isFlip ? "text-[10px]" : "flex gap-1.5"}>
                              {br > 0 && <span className="font-bold text-emerald-400">{br} Broward</span>}
                              {!isFlip && ph > 0 && <span className="font-bold text-sky-300">· {ph} 📞</span>}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </>
              ) : (
                <div>
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-slate-900 px-3.5 py-2.5">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-white truncate">
                        {selectedCategory
                          ? `${CAT_ICONS[selectedCategory] || ""} ${selectedCategory}`
                          : search.trim() || countyFilter !== "All" || onlyVetted || onlyRedFlags
                          ? "Filtered South Florida Vendors"
                          : "All South Florida Vendors"}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {filteredVendors.length} shown · Tap any vendor for full dossier, direct phone, credits, red flags &amp; booking
                      </div>
                    </div>
                    <button
                      onClick={() => {
                        setSelectedCategory(null);
                        setShowAllList(false);
                        setSearch("");
                        setCountyFilter("All");
                        setOnlyVetted(false);
                        setOnlyRedFlags(false);
                      }}
                      className="shrink-0 rounded-lg bg-sky-500/20 px-3 py-2 text-xs font-bold text-sky-300"
                    >
                      ← All Departments
                    </button>
                  </div>

                  {/* DESKTOP & TABLET FULL-DATA SPREADSHEET TABLE VIEW */}
                  {(isDesktop || isTablet) && viewStyle === "table" ? (
                    <div className="scroll-x rounded-2xl border border-slate-800 bg-slate-900">
                      <table className="w-full table-fixed text-left text-xs">
                        <thead className="border-b border-slate-800 bg-slate-950/80 text-[10px] uppercase tracking-wider text-slate-400">
                          <tr>
                            <th className="w-[22%] px-3 py-3">Vendor &amp; Location</th>
                            <th className="w-[12%] px-2 py-3">County</th>
                            <th className="w-[14%] px-2 py-3">Key Contact</th>
                            <th className="w-[16%] px-2 py-3">Direct Phone</th>
                            <th className="w-[12%] px-2 py-3">Rating</th>
                            <th className="w-[16%] px-2 py-3">Capabilities</th>
                            <th className="w-[8%] px-2 py-3 text-right">Open</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-800/80">
                          {filteredVendors.map((v) => {
                            const selected = activeVendor?.Name === v.Name;
                            const telHref = firstPhoneHref(v.Phone);
                            const warn = hasWarningFlag(v);
                            return (
                              <tr
                                key={`${v.Category}-${v.Name}`}
                                onClick={() => selectVendor(v)}
                                className={`cursor-pointer transition ${
                                  selected ? "bg-sky-500/15" : "hover:bg-slate-800/60"
                                }`}
                              >
                                <td className="px-3 py-3 align-top">
                                  <div className="line-clamp-2 font-bold leading-snug text-white">{v.Name}</div>
                                  <div className="truncate text-[11px] text-slate-400">{v.Category} · {v.City}</div>
                                </td>
                                <td className="px-2 py-3 align-top">
                                  <span className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-bold ${countyBadgeClass(v.County)}`}>
                                    {v.County}
                                  </span>
                                </td>
                                <td className="truncate px-2 py-3 align-top text-slate-300">
                                  {v.Owner || "—"}
                                </td>
                                <td className="px-2 py-3 align-top break-words">
                                  {telHref ? (
                                    <a
                                      href={telHref}
                                      onClick={(e) => e.stopPropagation()}
                                      className="font-bold text-emerald-300 hover:underline break-words"
                                    >
                                      {v.Phone}
                                    </a>
                                  ) : (
                                    <span className="text-slate-500">—</span>
                                  )}
                                </td>
                                <td className="px-2 py-3 align-top">
                                  {warn && (
                                    <span className="mb-0.5 inline-block rounded bg-rose-500/20 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                                      ⚠️ Red Flag
                                    </span>
                                  )}
                                  <div className="truncate text-[11px] text-amber-300">{v.Rating || "—"}</div>
                                </td>
                                <td className="px-2 py-3 align-top text-slate-300">
                                  <div className="line-clamp-2 leading-snug">{v.Specialty}</div>
                                </td>
                                <td className="px-2 py-3 align-top text-right">
                                  <button
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      selectVendor(v);
                                    }}
                                    className="rounded-lg bg-sky-500/20 px-2 py-1 text-[10px] font-bold text-sky-300 hover:bg-sky-400 hover:text-slate-950"
                                  >
                                    Open
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    /* CARDS VIEW (3-col Desktop, 2-col Tablet, 1-col Samsung Phone & Flip High-Contrast Tap Cards) */
                    <div className={`grid gap-2.5 ${isDesktop ? "grid-cols-2 xl:grid-cols-3" : isTablet ? "grid-cols-2" : "grid-cols-1"}`}>
                      {filteredVendors.map((v) => {
                        const telHref = firstPhoneHref(v.Phone);
                        const isSel = isDesktop && activeVendor?.Name === v.Name;
                        const warn = hasWarningFlag(v);
                        return (
                          <div
                            key={`${v.Category}-${v.Name}`}
                            onClick={() => selectVendor(v)}
                            className={`cursor-pointer rounded-2xl border p-3.5 transition break-words ${
                              isSel
                                ? "border-sky-400 bg-sky-500/10"
                                : "border-slate-800 bg-slate-900/95 hover:border-sky-400/70"
                            }`}
                          >
                            <div className="mb-1 flex items-start justify-between gap-2">
                              <div className="text-sm font-bold text-white leading-snug">{v.Name}</div>
                              <span className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${countyBadgeClass(v.County)}`}>
                                {v.County}
                              </span>
                            </div>
                            <div className="mb-1.5 text-[11px] text-slate-400">
                              📍 {v.City} · {v.Category}
                            </div>
                            {v.Owner && !isFlip && (
                              <div className="mb-1 text-[11px] font-semibold text-sky-300">👤 {v.Owner}</div>
                            )}
                            <p className={`mb-2 text-xs leading-relaxed text-slate-300 ${isFlip ? "line-clamp-2" : "line-clamp-3"}`}>
                              {v.Specialty}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5">
                              {v.Phone && !isFlip && (
                                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                                  📞 {v.Phone}
                                </span>
                              )}
                              {v.Rating && (
                                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                                  ⭐ {v.Rating}
                                </span>
                              )}
                              {warn && (
                                <span className="rounded-md bg-rose-500/20 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                  ⚠️ Red Flag
                                </span>
                              )}
                            </div>
                            {/* Big Thumb-Friendly Call Button on Flip & Mobile Phones */}
                            {isMobileShell && telHref && (
                              <a
                                href={telHref}
                                onClick={(e) => e.stopPropagation()}
                                className="mt-2.5 flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-emerald-400 py-2 text-xs font-extrabold text-slate-950"
                              >
                                <Phone className="h-3.5 w-3.5" /> Call {v.Phone}
                              </a>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CREWS */}
          {tab === "crews" && (
            <div>
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-white">South Florida Film Crews &amp; Dept Heads ({CREWS.length})</h2>
                  <p className="text-xs text-slate-400">Camera Ops, Sound Mixers, Gaffers, Grips, HMU/SFX, Aerial/Marine, Stunts &amp; IATSE 477</p>
                </div>
              </div>
              <div className="mb-3 relative">
                <Search className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-slate-400" />
                <input
                  type="search"
                  value={crewSearch}
                  onChange={(e) => setCrewSearch(e.target.value)}
                  placeholder="Search crews by role, name, phone, union, or credits…"
                  className="w-full min-h-[42px] rounded-xl border border-slate-700/80 bg-slate-800/90 py-2 pl-9 pr-3 text-xs sm:text-sm text-white placeholder-slate-400 outline-none focus:border-sky-400"
                />
              </div>
              <div className="no-scrollbar scroll-x mb-3 flex gap-1.5 pb-1">
                {["All", "Broward", "Palm Beach", "Miami-Dade", "Tri-County"].map((c) => (
                  <button
                    key={c}
                    onClick={() => setCrewCounty(c)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold border ${
                      crewCounty === c ? "bg-sky-400 text-slate-950 border-sky-400" : "bg-slate-800 text-slate-300 border-slate-700"
                    }`}
                  >
                    {c}
                  </button>
                ))}
              </div>
              <div className={`grid gap-3 ${isDesktop ? "grid-cols-2 xl:grid-cols-3" : isTablet ? "grid-cols-2" : "grid-cols-1"}`}>
                {filteredCrews.map((c) => {
                  const telHref = firstPhoneHref(c.Phone);
                  return (
                    <div key={c.Name} className="rounded-2xl border border-slate-800 bg-slate-900 p-4 break-words">
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${countyBadgeClass(c.County)}`}>{c.County}</span>
                        {c.Union && <span className="rounded-full bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold text-teal-300">{c.Union}</span>}
                      </div>
                      <h3 className="text-sm font-extrabold text-white">{c.Name}</h3>
                      <div className="text-xs font-semibold text-sky-300 mt-0.5">{c.Role}</div>
                      <p className="mt-1.5 text-xs text-slate-300 leading-relaxed">{c.Credits}</p>
                      {c.Rating && <div className="mt-2 text-[11px] text-amber-300">⭐ {c.Rating}</div>}
                      <div className="mt-3 flex flex-wrap gap-2">
                        {telHref && (
                          <a href={telHref} className="flex min-h-[40px] flex-1 items-center justify-center gap-1 rounded-xl bg-emerald-400 px-3 py-1.5 text-xs font-extrabold text-slate-950">
                            <Phone className="h-3.5 w-3.5" /> {c.Phone}
                          </a>
                        )}
                        {c.Website && (
                          <a href={c.Website} target="_blank" rel="noreferrer" className="flex min-h-[40px] items-center justify-center rounded-xl bg-sky-400 px-3 py-1.5 text-xs font-bold text-slate-950">
                            Roster ↗
                          </a>
                        )}
                        <button
                          onClick={() => shareItem(`FilmWorks Crew: ${c.Name}`, `${c.Role} (${c.County}) · ${c.Phone || ""} — ${c.Credits}`, c.Website)}
                          className="flex min-h-[40px] items-center justify-center rounded-xl border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-bold text-slate-200"
                        >
                          🔗 Share
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: EVENTS (ZERO DEMO EVENTS — REAL TEAM EVENTS ONLY) */}
          {tab === "events" && (
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-white">South Florida Events</h2>
                  <p className="text-xs text-slate-400">Real team-tracked film, creator, gala &amp; venue events</p>
                </div>
                <button onClick={() => setShowEventModal(true)} className="flex min-h-[40px] items-center gap-1 rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-extrabold text-slate-950">
                  <Plus className="h-3.5 w-3.5" /> Add Event
                </button>
              </div>
              {events.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-8 text-center">
                  <Ticket className="mx-auto mb-2.5 h-8 w-8 text-sky-400" />
                  <h3 className="text-sm font-extrabold text-white">No Events Added Yet</h3>
                  <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                    All placeholder events have been cleared. Tap <strong>Add Event</strong> to log a real Broward, Palm Beach, or Miami-Dade shoot, gala, or industry summit for leadership.
                  </p>
                  <button
                    onClick={() => setShowEventModal(true)}
                    className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-sky-400 px-4 py-2 text-xs font-extrabold text-slate-950"
                  >
                    <Plus className="h-4 w-4" /> Log First Real Event
                  </button>
                </div>
              ) : (
                <>
                  <div className="no-scrollbar scroll-x mb-3 flex gap-1.5 pb-1">
                    {["All", "Broward", "Palm Beach", "Miami-Dade", "Film & Industry", "Domes / Venue / Gala", "Creator & AI"].map((f) => (
                      <button
                        key={f}
                        onClick={() => setEventFilter(f)}
                        className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold border ${
                          eventFilter === f ? "bg-sky-400 text-slate-950 border-sky-400" : "bg-slate-800 text-slate-300 border-slate-700"
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                  <div className={`grid gap-3 ${isDesktop || isTablet ? "grid-cols-2" : "grid-cols-1"}`}>
                    {events
                      .filter((e) => eventFilter === "All" || e.county === eventFilter || e.event_type === eventFilter)
                      .map((ev) => {
                        const me = userEmail || "Brian D'Antoni";
                        const going = ev.rsvp_emails.includes(me);
                        return (
                          <div key={ev.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap gap-1.5">
                                <span className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${countyBadgeClass(ev.county)}`}>{ev.county}</span>
                                <span className="rounded-full border border-teal-500/30 bg-teal-500/15 px-2 py-0.5 text-[10px] font-bold text-teal-300">{ev.event_type}</span>
                              </div>
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] font-bold text-amber-300">{ev.event_date} · {ev.event_time}</span>
                                <button onClick={() => deleteEvent(ev.id)} title="Remove Event" className="text-slate-500 hover:text-rose-400">
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>
                            <h3 className="text-sm font-bold text-white">{ev.title}</h3>
                            <p className="mt-1 text-[11px] text-slate-400">
                              📍 {ev.venue} {ev.rsvp_emails.length > 0 && `· 👥 Going: ${ev.rsvp_emails.join(", ")}`}
                            </p>
                            <p className="mt-2 text-xs leading-relaxed text-slate-300">{ev.notes}</p>
                            <div className="mt-3 flex flex-wrap gap-1.5">
                              <button
                                onClick={() => toggleEventRsvp(ev)}
                                className={`flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${going ? "bg-sky-400 text-slate-950" : "border border-slate-700 bg-slate-800 text-slate-200"}`}
                              >
                                {going ? <Check className="h-3 w-3" /> : <Plus className="h-3 w-3" />} {going ? "Going" : "Mark Going"}
                              </button>
                              <a href={gcalUrl(ev.title, ev.event_date, ev.event_time, ev.venue, ev.notes)} target="_blank" rel="noreferrer" className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-200">
                                📅 Calendar
                              </a>
                              <button onClick={() => pitchToGazette("Events", `${ev.title} (${ev.county})`, `${ev.event_date} at ${ev.venue} — ${ev.notes}`)} className="rounded-lg border border-teal-500/40 bg-teal-500/15 px-2.5 py-1.5 text-[11px] font-bold text-teal-300">
                                🗞️ Gazette
                              </button>
                              <button onClick={() => shareItem(ev.title, `${ev.event_date} at ${ev.event_time} · ${ev.venue} (${ev.county})`)} className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-200">
                                🔗 Share
                              </button>
                              <a href={execMailto(`Event: ${ev.title}`, `Event: ${ev.title}\nDate: ${ev.event_date} ${ev.event_time}\nVenue: ${ev.venue}\nNotes: ${ev.notes}`)} className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-300">
                                📤 Email Execs
                              </a>
                            </div>
                          </div>
                        );
                      })}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: MEETINGS (ZERO DEMO MEETINGS — REAL MEETINGS ONLY) */}
          {tab === "meetings" && (
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-white">Executive Vendor Meetings</h2>
                  <p className="text-xs text-slate-400">Real vendor calls, Zooms &amp; Wingate tours scheduled by leadership</p>
                </div>
                <button onClick={() => setTab("vendors")} className="min-h-[40px] rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-extrabold text-slate-950">
                  + Book From Vendors
                </button>
              </div>
              {meetings.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/60 p-8 text-center">
                  <Calendar className="mx-auto mb-2.5 h-8 w-8 text-emerald-400" />
                  <h3 className="text-sm font-extrabold text-white">No Scheduled Meetings Yet</h3>
                  <p className="mx-auto mt-1 max-w-md text-xs text-slate-400">
                    All sample meetings were removed. Open any vendor in the <strong>Vendors</strong> tab and click <strong>Save Meeting to Calendar</strong> to track real calls and Wingate tours here.
                  </p>
                  <button
                    onClick={() => setTab("vendors")}
                    className="mt-4 inline-flex min-h-[42px] items-center gap-1.5 rounded-xl bg-emerald-400 px-4 py-2 text-xs font-extrabold text-slate-950"
                  >
                    Browse Vendors to Book →
                  </button>
                </div>
              ) : (
                <div className={`grid gap-3 ${isDesktop || isTablet ? "grid-cols-2" : "grid-cols-1"}`}>
                  {meetings.map((m) => (
                    <div key={m.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-300">{m.meeting_date} · {m.meeting_time}</span>
                        <div className="flex items-center gap-2">
                          <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-300">{m.status}</span>
                          <button onClick={() => deleteMeeting(m.id)} title="Remove Meeting" className="text-slate-500 hover:text-rose-400">
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                      <h3 className="text-sm font-bold text-white">{m.vendor_name}</h3>
                      <p className="mt-1 text-[11px] text-slate-400">👤 {m.exec_host} · 🎬 {m.department} · 📍 {m.format}</p>
                      <p className="mt-2 text-xs text-slate-300">{m.notes}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        <a href={gcalUrl(`FilmWorks Vendor Meeting: ${m.vendor_name}`, m.meeting_date, m.meeting_time, m.format, `Host: ${m.exec_host}\nNotes: ${m.notes}`)} target="_blank" rel="noreferrer" className="rounded-lg bg-sky-400 px-3 py-1.5 text-[11px] font-bold text-slate-950">
                          📅 Google Calendar
                        </a>
                        <a href={`mailto:?subject=${encodeURIComponent(`Meeting Confirmation: ${m.vendor_name} + FilmWorks`)}&body=${encodeURIComponent(`Confirming ${m.format} on ${m.meeting_date} at ${m.meeting_time}.\n\nAgenda: ${m.notes}`)}`} className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-[11px] font-bold text-slate-200">
                          ✉️ Email Invite
                        </a>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* TAB 5: INTEL & TAX FEED */}
          {tab === "feed" && (
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-white">Tax Incentives &amp; South Florida Intel</h2>
                  <p className="text-xs text-slate-400">Verified Broward rebate tiers, permit windows &amp; executive field updates</p>
                </div>
                <button onClick={() => setShowLogModal(true)} className="flex min-h-[40px] items-center gap-1 rounded-xl bg-sky-400 px-3.5 py-2 text-xs font-extrabold text-slate-950">
                  <Plus className="h-3.5 w-3.5" /> Add Intel
                </button>
              </div>
              <div className="no-scrollbar scroll-x mb-3 flex gap-1.5 pb-1">
                {["All", "Taxes & Rebates", "New Shoots", "Content & AI"].map((f) => (
                  <button
                    key={f}
                    onClick={() => setFeedFilter(f)}
                    className={`shrink-0 rounded-full px-3 py-1.5 text-xs font-bold border ${
                      feedFilter === f ? "bg-sky-400 text-slate-950 border-sky-400" : "bg-slate-800 text-slate-300 border-slate-700"
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
              <div className={`grid gap-3 ${isDesktop || isTablet ? "grid-cols-2" : "grid-cols-1"}`}>
                {feed
                  .filter((f) => feedFilter === "All" || f.category === feedFilter)
                  .map((item) => (
                    <div key={item.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-300">{item.category}</span>
                        <span className="text-[11px] text-slate-400">{item.source_label}</span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{item.title}</h3>
                      <p className="mt-1.5 text-xs leading-relaxed text-slate-300">{item.summary}</p>
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {item.source_url && (
                          <a href={item.source_url} target="_blank" rel="noreferrer" className="rounded-lg bg-sky-400 px-2.5 py-1.5 text-[11px] font-bold text-slate-950">
                            Source ↗
                          </a>
                        )}
                        <button onClick={() => pitchToGazette(item.category, item.title, item.summary)} className="rounded-lg border border-teal-500/40 bg-teal-500/15 px-2.5 py-1.5 text-[11px] font-bold text-teal-300">
                          🗞️ Pitch Gazette
                        </button>
                        <button onClick={() => shareItem(item.title, item.summary, item.source_url)} className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1.5 text-[11px] font-bold text-slate-200">
                          🔗 Share
                        </button>
                        <a href={execMailto(item.title, `${item.category}\n\n${item.title}\n\n${item.summary}`)} className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-300">
                          📤 Email Execs
                        </a>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* TAB 6: SUNDAZE GAZETTE */}
          {tab === "gazette" && (
            <div>
              <div className="mb-3 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-extrabold text-white">The Sundaze Gazette Desk</h2>
                  <p className="text-xs text-slate-400">Live editorial stories synced from Sundaze Gazette Newsroom</p>
                </div>
                <a href={SUNDAZE_SHEET_URL} target="_blank" rel="noreferrer" className="flex min-h-[40px] items-center gap-1 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-bold text-amber-300">
                  Newsroom Sheet <ExternalLink className="h-3 w-3" />
                </a>
              </div>
              <div className={`grid gap-3 ${isDesktop || isTablet ? "grid-cols-2" : "grid-cols-1"}`}>
                {gazette.map((g) => (
                  <div key={g.id} className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <span className="rounded-md bg-pink-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-pink-300">{g.story_code} · {g.category}</span>
                      <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-300">{g.status}</span>
                    </div>
                    <h3 className="text-sm font-bold text-white">{g.title}</h3>
                    <p className="mt-1.5 text-xs text-slate-300">{g.angle}</p>
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      <button onClick={() => cycleGazetteStatus(g)} className="rounded-lg border border-teal-500/40 bg-teal-500/15 px-2.5 py-1.5 text-[11px] font-bold text-teal-300">
                        Advance Status →
                      </button>
                      <a href={execMailto(`Sundaze Gazette: ${g.title}`, `${g.story_code} (${g.status})\n\n${g.title}\n\n${g.angle}`)} className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-bold text-amber-300">
                        📤 Email Editorial
                      </a>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 7: WINGATE MAP, PERMITS & OFF-DUTY POLICE */}
          {tab === "map" && (
            <div className={`grid gap-4 ${isDesktop || isTablet ? "grid-cols-2" : "grid-cols-1"}`}>
              <div className="rounded-2xl border border-slate-800 bg-gradient-to-b from-slate-900 to-[#0c1a2e] p-5 text-center">
                <div className="mb-3 text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Wingate Campus Radius · 1300–1400 NW 31st Ave, Fort Lauderdale
                </div>
                <div className="mx-auto flex h-60 w-60 max-w-full flex-col items-center justify-center rounded-full border border-dashed border-amber-400/40 bg-amber-500/5">
                  <span className="mb-1.5 text-[10px] font-bold text-amber-300">60 min · Miami-Dade ({dadeCount}) &amp; WPB ({pbCount})</span>
                  <div className="flex h-40 w-40 flex-col items-center justify-center rounded-full border border-dashed border-sky-400/50 bg-sky-500/10">
                    <span className="mb-1.5 text-[10px] font-bold text-sky-300">30 min · Boca / Hollywood / Doral</span>
                    <div className="flex h-20 w-20 flex-col items-center justify-center rounded-full border border-teal-400/70 bg-teal-500/20">
                      <span className="text-xs font-black text-white">WINGATE</span>
                      <span className="text-[9px] font-bold text-teal-200">Broward ({browardCount})</span>
                    </div>
                  </div>
                </div>
              </div>
              <div className="rounded-2xl border border-slate-800 bg-slate-900 p-5">
                <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-extrabold uppercase text-emerald-300">
                  Tri-County Permitting &amp; Off-Duty Police
                </span>
                <h3 className="mt-2 text-sm font-bold text-white">Direct Commission &amp; Police Detail Lines</h3>
                <ul className="mt-2.5 space-y-2.5 text-xs leading-relaxed text-slate-300">
                  <li>
                    <strong className="text-emerald-300">Film Lauderdale (Broward):</strong>{" "}
                    <a href="tel:9543578788" className="underline text-white">(954) 357-8788</a> · 27 cities · 20%–30% rebates · May 1–Oct 31 Sea Turtle beach lighting rules.
                  </li>
                  <li>
                    <strong className="text-emerald-300">Broward Police Film Details:</strong> FLPD{" "}
                    <a href="tel:9548285700" className="underline text-white">(954) 828-5700</a> · BSO{" "}
                    <a href="tel:9548318900" className="underline text-white">(954) 831-8900</a> · Hollywood PD{" "}
                    <a href="tel:9549674375" className="underline text-white">(954) 967-4375</a>.
                  </li>
                  <li>
                    <strong className="text-sky-300">Palm Beach (PBFilm &amp; PBSO):</strong>{" "}
                    <a href="tel:5612331000" className="underline text-white">(561) 233-1000</a> · Free 3-day public permits · PBSO{" "}
                    <a href="tel:5616883000" className="underline text-white">(561) 688-3000</a>.
                  </li>
                  <li>
                    <strong className="text-amber-300">Miami-Dade (FilMiami &amp; Miami PD):</strong>{" "}
                    <a href="tel:3053753288" className="underline text-white">(305) 375-3288</a> · 3–7 day Apply4 permits · Miami PD{" "}
                    <a href="tel:3056036510" className="underline text-white">(305) 603-6510</a>.
                  </li>
                </ul>
                <div className="mt-4 flex flex-wrap gap-2">
                  <a href="https://filmlauderdale.org" target="_blank" rel="noreferrer" className="rounded-lg bg-sky-400 px-3 py-2 text-xs font-bold text-slate-950">Film Lauderdale ↗</a>
                  <a href="https://www.pbfilm.com" target="_blank" rel="noreferrer" className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200">PBFilm ↗</a>
                  <a href="https://www.filmiami.org" target="_blank" rel="noreferrer" className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-bold text-slate-200">FilMiami ↗</a>
                </div>
              </div>
            </div>
          )}
        </main>

        {/* DESKTOP RIGHT PINNED EXECUTIVE DOSSIER RAIL */}
        {isDesktop && (
          <aside className="sticky top-16 h-[calc(100dvh-4rem)] w-[340px] shrink-0 overflow-y-auto border-l border-slate-800 bg-[#0d1527] p-5 xl:w-[380px] 2xl:w-[440px]">
            {activeVendor ? (
              renderVendorDetail(activeVendor, false)
            ) : (
              <div className="space-y-4">
                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">
                    Production Coordinator Dossier
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-300">
                    Select any vendor from the directory or spreadsheet table to inspect their owner contact, direct phone, drive time from Wingate, star rating, red-flag audit, deal pitch, and meeting scheduler here.
                  </p>
                  <a
                    href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(WINGATE_ORIGIN)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="mt-3 flex items-center justify-between gap-2 rounded-xl border border-sky-500/30 bg-sky-500/10 px-3 py-2.5 text-xs font-bold text-sky-300"
                  >
                    <span className="flex items-center gap-1.5">
                      <Navigation className="h-3.5 w-3.5 shrink-0" /> Wingate on Google Maps
                    </span>
                    <ExternalLink className="h-3.5 w-3.5 shrink-0" />
                  </a>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    <button
                      onClick={() => setShowAddVendorModal(true)}
                      className="rounded-xl bg-sky-400 py-2 text-xs font-extrabold text-slate-950"
                    >
                      + Add Vendor
                    </button>
                    <button
                      onClick={exportCsv}
                      className="rounded-xl border border-slate-700 bg-slate-800 py-2 text-xs font-bold text-slate-200"
                    >
                      Export Filtered CSV
                    </button>
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-white">📊 Tri-County Coverage</span>
                    <span className="text-[11px] font-bold text-emerald-300">{allVendors.length} Total</span>
                  </div>
                  <div className="space-y-2 text-xs">
                    {[
                      { label: "Broward (Rebate Priority)", count: browardCount, color: "bg-emerald-400" },
                      { label: "Miami-Dade", count: dadeCount, color: "bg-amber-400" },
                      { label: "Palm Beach", count: pbCount, color: "bg-sky-400" },
                    ].map((row) => (
                      <div key={row.label}>
                        <div className="mb-1 flex justify-between text-[11px]">
                          <span className="text-slate-300">{row.label}</span>
                          <span className="font-bold text-white">{row.count}</span>
                        </div>
                        <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                          <div
                            className={`h-full rounded-full ${row.color}`}
                            style={{ width: `${Math.max(6, Math.round((row.count / Math.max(1, allVendors.length)) * 100))}%` }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl border border-slate-800 bg-slate-900 p-4">
                  <div className="mb-2 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-white">📅 Scheduled Vendor Meetings</span>
                    <button onClick={() => setTab("meetings")} className="text-[11px] font-bold text-sky-400">Open →</button>
                  </div>
                  {meetings.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      No meetings scheduled yet. Select any vendor to book a real intro call or Wingate tour.
                    </p>
                  ) : (
                    <div className="space-y-2">
                      {meetings.slice(0, 4).map((m) => (
                        <div key={m.id} className="rounded-xl border border-slate-800 bg-slate-950/60 p-2.5 text-xs">
                          <div className="font-bold text-white">{m.vendor_name}</div>
                          <div className="text-[11px] text-emerald-300">{m.meeting_date} · {m.meeting_time} ({m.format})</div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}
          </aside>
        )}
      </div>

      {/* SAMSUNG PHONE & FLIP-PHONE THUMB BOTTOM NAVIGATION (5 BIG SLOTS — NOTHING CUT OFF!) */}
      {isMobileShell && (
        <nav className="safe-pb fixed bottom-0 left-0 right-0 z-30 border-t border-slate-800 bg-[#0d162a]/95 backdrop-blur-md">
          <div className={`mx-auto grid grid-cols-5 ${deviceMode === "flip" ? "max-w-[344px]" : "max-w-xl"} px-1 pt-1.5`}>
            {(
              [
                { k: "vendors" as TabKey, label: "Vendors", Icon: Clapperboard },
                { k: "crews" as TabKey, label: "Crews", Icon: Users },
                { k: "events" as TabKey, label: "Events", Icon: Ticket },
                { k: "meetings" as TabKey, label: "Meetings", Icon: Calendar },
              ] as const
            ).map(({ k, label, Icon }) => (
              <button
                key={k}
                onClick={() => {
                  setMoreDrawerOpen(false);
                  setTab(k);
                }}
                className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl py-1 font-bold ${
                  isFlip ? "text-[10px]" : "text-[11px]"
                } ${tab === k && !moreDrawerOpen ? "text-sky-400 bg-sky-400/10" : "text-slate-400"}`}
              >
                <Icon className="h-4 w-4" />
                <span>{label}</span>
              </button>
            ))}
            <button
              onClick={() => setMoreDrawerOpen(!moreDrawerOpen)}
              className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl py-1 font-bold ${
                isFlip ? "text-[10px]" : "text-[11px]"
              } ${
                moreDrawerOpen || tab === "feed" || tab === "gazette" || tab === "map"
                  ? "text-sky-400 bg-sky-400/10"
                  : "text-slate-400"
              }`}
            >
              <Menu className="h-4 w-4" />
              <span>More</span>
            </button>
          </div>
        </nav>
      )}

      {/* SAMSUNG / FLIP-PHONE "MORE" SHEET (All Remaining Tabs + Add Vendor + Screen Mode Switcher) */}
      {isMobileShell && moreDrawerOpen && (
        <div
          onClick={() => setMoreDrawerOpen(false)}
          className="fixed inset-0 z-40 flex items-end justify-center bg-slate-950/80 backdrop-blur-sm pb-16"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full ${deviceMode === "flip" ? "max-w-[344px]" : "max-w-xl"} rounded-t-3xl border-t border-slate-700 bg-[#111827] p-4 shadow-2xl`}
          >
            <div className="mb-3 flex items-center justify-between">
              <span className="text-sm font-extrabold text-white">More FilmWorks Tools</span>
              <button onClick={() => setMoreDrawerOpen(false)} className="rounded-full bg-slate-800 p-1.5 text-slate-300">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-2">
              {[
                { k: "feed" as TabKey, label: "Tax Incentives & Intel Feed", Icon: Newspaper },
                { k: "gazette" as TabKey, label: "The Sundaze Gazette Desk", Icon: Compass },
                { k: "map" as TabKey, label: "Wingate Map, Permits & Police", Icon: MapPin },
              ].map(({ k, label, Icon }) => (
                <button
                  key={k}
                  onClick={() => {
                    setTab(k);
                    setMoreDrawerOpen(false);
                  }}
                  className={`flex min-h-[46px] w-full items-center gap-3 rounded-xl border px-3.5 py-2.5 text-left text-xs font-bold ${
                    tab === k
                      ? "border-sky-400 bg-sky-400/15 text-sky-300"
                      : "border-slate-800 bg-slate-900 text-slate-200"
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0 text-sky-400" /> {label}
                </button>
              ))}
              <button
                onClick={() => {
                  setMoreDrawerOpen(false);
                  setShowAddVendorModal(true);
                }}
                className="flex min-h-[46px] w-full items-center gap-3 rounded-xl bg-sky-400 px-3.5 py-2.5 text-left text-xs font-extrabold text-slate-950"
              >
                <Plus className="h-4 w-4 shrink-0" /> Add New Vendor to Directory
              </button>
              <a
                href={MASTER_SHEET_URL}
                target="_blank"
                rel="noreferrer"
                className="flex min-h-[46px] w-full items-center justify-between rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs font-bold text-emerald-300"
              >
                <span>Open Live Master Google Sheet</span>
                <ExternalLink className="h-4 w-4" />
              </a>
            </div>

            <div className="mt-4 border-t border-slate-800 pt-3">
              <div className="mb-1.5 text-[10px] font-bold uppercase text-slate-400">Screen Layout Mode</div>
              <div className="grid grid-cols-4 gap-1.5">
                {(
                  [
                    { k: "auto", label: "Auto", Icon: Smartphone },
                    { k: "flip", label: "Flip", Icon: Smartphone },
                    { k: "phone", label: "Phone", Icon: Smartphone },
                    { k: "tablet", label: "Tablet", Icon: Tablet },
                  ] as const
                ).map(({ k, label }) => (
                  <button
                    key={k}
                    onClick={() => setDeviceMode(k)}
                    className={`min-h-[38px] rounded-lg text-[11px] font-bold ${
                      deviceMode === k ? "bg-sky-400 text-slate-950" : "bg-slate-800 text-slate-300"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MOBILE / TABLET / FLIP VENDOR DOSSIER DRAWER */}
      {!isDesktop && mobileModalOpen && activeVendor && (
        <div
          onClick={() => setMobileModalOpen(false)}
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm sm:p-4"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92dvh] w-full max-w-2xl overflow-y-auto rounded-t-3xl sm:rounded-3xl border border-slate-700 bg-[#111827] p-4 sm:p-6"
          >
            {renderVendorDetail(activeVendor, true)}
          </div>
        </div>
      )}

      {/* ADD VENDOR MODAL */}
      {showAddVendorModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3">
          <div className="max-h-[90dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-700 bg-[#111827] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">🎬 Add New South Florida Vendor</h3>
              <button onClick={() => setShowAddVendorModal(false)} className="rounded-full bg-slate-800 p-1.5 text-slate-300"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-2.5">
              <input value={nvName} onChange={(e) => setNvName(e.target.value)} placeholder="Company or person name *" className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2">
                <select value={nvCat} onChange={(e) => setNvCat(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white">
                  {Object.keys(CAT_ICONS).map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select value={nvCounty} onChange={(e) => setNvCounty(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white">
                  <option>Broward</option>
                  <option>Palm Beach</option>
                  <option>Miami-Dade</option>
                  <option>Tri-County</option>
                </select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={nvCity} onChange={(e) => setNvCity(e.target.value)} placeholder="City (e.g., Fort Lauderdale)" className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
                <input value={nvPhone} onChange={(e) => setNvPhone(e.target.value)} placeholder="Direct phone" className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input value={nvOwner} onChange={(e) => setNvOwner(e.target.value)} placeholder="Key contact / owner" className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
                <input value={nvEmail} onChange={(e) => setNvEmail(e.target.value)} placeholder="Email address" className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              </div>
              <input value={nvWebsite} onChange={(e) => setNvWebsite(e.target.value)} placeholder="Website URL (https://…)" className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              <textarea rows={2} value={nvSpecialty} onChange={(e) => setNvSpecialty(e.target.value)} placeholder="Services, movie/TV credits, equipment, or notes…" className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              <button onClick={addNewVendor} className="min-h-[44px] w-full rounded-xl bg-gradient-to-r from-sky-400 to-teal-400 py-2.5 text-xs font-extrabold text-slate-950">
                Save Vendor to Directory
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ADD EVENT MODAL */}
      {showEventModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3">
          <div className="w-full max-w-lg rounded-3xl border border-slate-700 bg-[#111827] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">🎟️ Add Real South Florida Event</h3>
              <button onClick={() => setShowEventModal(false)} className="rounded-full bg-slate-800 p-1.5 text-slate-300"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-2.5">
              <input value={evTitle} onChange={(e) => setEvTitle(e.target.value)} placeholder="Event title…" className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2">
                <select value={evCounty} onChange={(e) => setEvCounty(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white">
                  <option>Broward</option><option>Palm Beach</option><option>Miami-Dade</option><option>Tri-County</option>
                </select>
                <select value={evType} onChange={(e) => setEvType(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white">
                  <option>Film &amp; Industry</option><option>Networking &amp; Summit</option><option>Festival / Screening</option><option>Domes / Venue / Gala</option><option>Creator &amp; AI</option>
                </select>
                <input type="date" value={evDate} onChange={(e) => setEvDate(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
                <input type="time" value={evTime} onChange={(e) => setEvTime(e.target.value)} className="rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              </div>
              <input value={evVenue} onChange={(e) => setEvVenue(e.target.value)} placeholder="Venue / location" className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              <textarea rows={2} value={evNotes} onChange={(e) => setEvNotes(e.target.value)} placeholder="Who should attend, key contacts, or notes…" className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button onClick={() => saveNewEvent(false)} className="min-h-[42px] rounded-xl bg-sky-400 py-2.5 text-xs font-extrabold text-slate-950">Save Event</button>
                <button onClick={() => saveNewEvent(true)} className="min-h-[42px] rounded-xl border border-teal-500/40 bg-teal-500/20 py-2.5 text-xs font-extrabold text-teal-200">Save + Pitch Gazette</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* FIELD QUICK-LOG MODAL */}
      {showLogModal && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/80 backdrop-blur-sm p-3">
          <div className="w-full max-w-lg rounded-3xl border border-slate-700 bg-[#111827] p-5">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="text-base font-extrabold text-white">⚡ Log Real Intel / Shoot Update</h3>
              <button onClick={() => setShowLogModal(false)} className="rounded-full bg-slate-800 p-1.5 text-slate-300"><X className="h-4 w-4" /></button>
            </div>
            <div className="space-y-2.5">
              <select value={logCat} onChange={(e) => setLogCat(e.target.value)} className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white">
                <option value="Taxes & Rebates">Taxes &amp; Rebates</option><option value="New Shoots">New Shoots</option><option value="Content & AI">Content &amp; AI</option>
              </select>
              <input value={logTitle} onChange={(e) => setLogTitle(e.target.value)} placeholder="Headline / what you spotted…" className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              <textarea rows={3} value={logBody} onChange={(e) => setLogBody(e.target.value)} placeholder="Details, shoot location, tax update, or source link…" className="w-full rounded-xl border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs text-white" />
              <div className="grid grid-cols-2 gap-2 pt-1">
                <button onClick={() => submitFieldLog(false)} className="min-h-[42px] rounded-xl bg-sky-400 py-2.5 text-xs font-extrabold text-slate-950">Post to Feed</button>
                <button onClick={() => submitFieldLog(true)} className="min-h-[42px] rounded-xl border border-teal-500/40 bg-teal-500/20 py-2.5 text-xs font-extrabold text-teal-200">Post + Pitch Gazette</button>
              </div>
            </div>
          </div>
        </div>
      )}

      {toastMsg && (
        <div className="fixed bottom-20 left-1/2 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-teal-600 px-4 py-2 text-xs font-bold text-white shadow-xl">
          {toastMsg}
        </div>
      )}
    </div>
  );
}
