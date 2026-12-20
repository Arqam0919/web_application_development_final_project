import { useEffect, useMemo, useState } from "react";
import {
  Activity, ArrowLeft, ArrowRight, ArrowUpRight,
  Banknote, Bell, Building2, Check, CheckCircle2, ChevronDown,
  ChevronLeft, ChevronRight, ClipboardCheck, CloudUpload,
  CreditCard, Download, Eye, EyeOff, FileCheck2, FileText, Filter, Heart, House, LayoutDashboard,
  LifeBuoy, LockKeyhole, LogOut, Mail, Menu, MessageSquare, MoreHorizontal,
  Pencil, Plus, Search, Settings, Shield, ShieldCheck, Siren, SlidersHorizontal, Trash2,
  Sparkles, Users, WalletCards, X
} from "lucide-react";
import "./app.css";

const apiUrl = import.meta.env.VITE_API_URL || "";
const homeIllustration = "/home-illustration.svg";
const familyIllustration = "/family-home-illustration.svg";
const imageHome = homeIllustration;
const imageFamily = familyIllustration;
const photoHome = "https://images.unsplash.com/photo-1600210492486-724fe5c67fb0?auto=format&fit=crop&w=1400&q=85";
const photoFamily = "https://images.unsplash.com/photo-1609220136736-443140cffec6?auto=format&fit=crop&w=1000&q=85";

const adminSections = [
  { heading: "Overview", items: [["Dashboard", "/admin/dashboard", LayoutDashboard]] },
  { heading: "Management", items: [["Customers", "/admin/customers", Users], ["Insurance policies", "/admin/policies", ShieldCheck], ["Applications", "/admin/applications", ClipboardCheck], ["Claims", "/admin/claims", FileCheck2], ["Payments", "/admin/payments", CreditCard]] },
  { heading: "Business", items: [["Reports & analytics", "/admin/reports", Activity], ["Website content", "/admin/content", Pencil], ["Support & inquiries", "/admin/support", MessageSquare]] },
  { heading: "System", items: [["Admin & staff", "/admin/staff", Users], ["Settings", "/admin/settings", Settings]] }
];

function routeNow() {
  return window.location.hash.replace(/^#/, "") || "/";
}
function go(route) {
  window.location.hash = route;
  window.scrollTo({ top: 0, behavior: "smooth" });
}
function isAdminRoute(route) { return route.startsWith("/admin"); }
async function apiRequest(path, options = {}) {
  const response = await fetch(`${apiUrl}/api/v1${path}`, {
    credentials: "include",
    ...options,
    headers: {
      ...(options.body instanceof FormData ? {} : { "Content-Type": "application/json" }),
      ...options.headers
    }
  });
  const responseText=response.status===204?"":await response.text();
  let result={};
  if(responseText){
    try {result=JSON.parse(responseText);}
    catch {result={message:`The server returned an unreadable response (${response.status}).`};}
  }
  if (!response.ok) throw new Error(result.message || "The request could not be completed.");
  return result;
}
function useApiData(path) {
  const [state,setState]=useState({data:null,loading:true,error:""});
  const [version,setVersion]=useState(0);
  useEffect(()=>{let active=true;apiRequest(path).then(data=>{if(active)setState({data,loading:false,error:""})}).catch(error=>{if(active)setState({data:null,loading:false,error:error.message})});return()=>{active=false}},[path,version]);
  return {...state,reload:()=>setVersion(current=>current+1)};
}
function Brand({ inverse = false, compact = false }) {
  return <a className={`brand ${inverse ? "brand-inverse" : ""}`} href="#/" aria-label="Ghar Shield home">
    <img src="/ghar-shield-logo.png" alt="" />
    {!compact && <span className="brand-caption">Apke Ghar, Hamari Hifazat</span>}
  </a>;
}
function InfoNotice({ children }) {
  if (!children) return null;
  return <div className="info-note"><ShieldCheck size={15} aria-hidden="true" /><span>{children}</span></div>;
}
function asContentRecord(value) {
  if(typeof value==="string") {
    try {const parsed=JSON.parse(value);return parsed&&typeof parsed==="object"&&!Array.isArray(parsed)?parsed:{};}
    catch {return {};}
  }
  return value&&typeof value==="object"&&!Array.isArray(value)?value:{};
}
function Button({ children, variant = "primary", ...props }) {
  return <button className={`button button-${variant}`} {...props}>{children}</button>;
}
function Status({ children }) {
  const kind = /paid|active|approved|available|closed/i.test(children) ? "good" : /due|pending|review|outstanding|draft/i.test(children) ? "warning" : /rejected|overdue|evidence/i.test(children) ? "bad" : "neutral";
  return <span className={`status status-${kind}`}>{children}</span>;
}
function PublicNav({ route }) {
  const [open, setOpen] = useState(false);
  const links = [["Home", "/"], ["About", "/about"], ["Plans", "/plans"], ["Explore more", "/explore"]];
  return <header className="public-header">
    <div className="topline"><div className="topline-inner"><a href="#/contact"><Mail size={14} /> Contact our team</a><span className="topline-right">Apke Ghar, Hamari Hifazat</span></div></div>
    <div className="nav-wrap">
      <Brand />
      <nav className={`public-nav ${open ? "nav-open" : ""}`} aria-label="Main navigation">
        {links.map(([label, href]) => <a className={route === href ? "nav-current" : ""} href={`#${href}`} key={href} onClick={() => setOpen(false)}>{label}</a>)}
        <a href="#/contact" onClick={() => setOpen(false)}>Contact</a>
        <div className="mobile-auth"><a href="#/login" onClick={() => setOpen(false)}>Sign in</a><a className="button button-primary" href="#/quote" onClick={() => setOpen(false)}>Get a quote <ArrowRight size={15} /></a></div>
      </nav>
      <div className="nav-actions"><a className="signin-link" href="#/login">Sign in</a><a className="button button-primary nav-quote" href="#/quote">Get a quote <ArrowRight size={15} /></a></div>
      <button className="menu-toggle" onClick={() => setOpen(!open)} aria-label={open ? "Close menu" : "Open menu"} aria-expanded={open}>{open ? <X /> : <Menu />}</button>
    </div>
  </header>;
}
function Footer() {
  return <footer className="site-footer"><div className="footer-grid">
    <div className="footer-brand"><Brand inverse /><p>Thoughtful guidance for homeowners navigating the questions, paperwork, and decisions around protecting home.</p><div className="footer-tagline">Apke Ghar, Hamari Hifazat</div></div>
    <div><h3>Explore</h3><a href="#/about">About us</a><a href="#/plans">Plans & options</a><a href="#/quote">Get a quote</a><a href="#/explore">Explore more</a></div>
    <div><h3>Homeowner support</h3><a href="#/claims-info">Claims guidance</a><a href="#/property">Property documents</a><a href="#/explore">FAQs</a><a href="#/contact">Contact our team</a></div>
    <div><h3>Get in touch</h3><p>Questions about your home coverage?</p><a href="#/contact">Send a message to our team <ArrowUpRight size={14} /></a><a className="admin-footer-link" href="#/admin/login">Administrator sign in</a></div>
  </div><div className="footer-bottom"><span>© {new Date().getFullYear()} Ghar Shield. All rights reserved.</span><span>Insurance coverage is subject to the applicable policy terms and eligibility.</span></div></footer>;
}
function PageIntro({ eyebrow, title, copy, image }) {
  const photo = image === familyIllustration ? photoFamily : photoHome;
  return <section className={`page-intro ${image ? "page-intro-photo" : ""}`} style={image ? { backgroundImage: `linear-gradient(90deg, rgba(6,19,47,.93), rgba(6,19,47,.52)), url("${photo}"), url("${image}")` } : undefined}>
    <div className="page-intro-inner"><span className="eyebrow">{eyebrow}</span><h1>{title}</h1>{copy && <p>{copy}</p>}</div>
  </section>;
}
function HomePage() {
  const {data}=useApiData("/content");
  const home=asContentRecord(data?.content?.home),services=asContentRecord(data?.content?.services);
  const testimonials=asContentRecord(data?.content?.testimonials).items;
  const approvedTestimonials=Array.isArray(testimonials)?testimonials.filter(item=>item?.approved===true&&typeof item.name==="string"&&typeof item.quote==="string"):[];
  return <>
    <section className="hero">
      <div className="hero-content"><div className="hero-kicker"><ShieldCheck size={16} /> HOME INSURANCE, WITH CARE</div>
        <h1>{home.hero_headline||<>Insurance that protects<br />what <em>matters most.</em></>}</h1>
        <p>{home.hero_description||"Explore home insurance options, keep your property information organized, and get support from our team when you need it."}</p>
        <div className="hero-actions"><a className="button button-gold" href="#/plans">Explore insurance plans <ArrowRight size={17} /></a><a className="hero-secondary" href="#/about">Get to know us <ArrowUpRight size={17} /></a></div>
        <div className="hero-assurance"><span><LockKeyhole size={15} /> Your information stays yours</span><span><Heart size={15} /> Here for homeowners</span></div>
      </div>
      <div className="hero-photo" role="img" aria-label="Warm, welcoming home interior"><div className="hero-image" style={{ backgroundImage: `url("${photoHome}"), url("${homeIllustration}")` }} /><div className="photo-caption"><span className="caption-icon"><House size={18} /></span><span><b>A little more peace of mind</b><small>Support that starts with listening</small></span><ShieldCheck size={22} className="caption-check" /></div><div className="photo-label">HOME, HELD WITH CARE</div></div>
      <div className="hero-ornament" aria-hidden="true" />
    </section>
    <section className="trust-strip"><div><ShieldCheck /><span><b>People-first support</b><small>Guidance at your pace</small></span></div><div><FileCheck2 /><span><b>Clear next steps</b><small>Less paperwork guesswork</small></span></div><div><LockKeyhole /><span><b>Privacy-minded</b><small>Your details stay yours</small></span></div></section>
    <section className="section section-centered"><div className="section-heading"><span className="eyebrow eyebrow-light">A clearer way forward</span><h2>Home protection,<br /><em>without the guesswork.</em></h2><p>{services.description||"Explore published plans, manage your home information and find support when you need it."}</p></div>
      <div className="feature-grid">{[
        [House, "Explore insurance plans", "Review currently available home insurance products and their published terms.", "/plans"],
        [FileCheck2, "Get help with a claim", "Find a clear checklist for documenting an incident and understanding the next steps.", "/claims-info"],
        [Heart, "Know someone is listening", "Bring your questions to our support team. No jargon, no pressure.", "/contact"]
      ].map(([Icon, title, text, href]) => <a className="feature-card" href={`#${href}`} key={title}><span className="feature-icon"><Icon size={22} /></span><h3>{title}</h3><p>{text}</p><span className="feature-link">Explore <ArrowRight size={15} /></span></a>)}</div>
    </section>
    <section className="split-section"><div className="split-image" style={{ backgroundImage: `url("${photoFamily}"), url("${familyIllustration}")` }} role="img" aria-label="A family home"><span className="image-chip"><ShieldCheck size={17} /> Apke Ghar, Hamari Hifazat</span></div><div className="split-copy"><span className="eyebrow eyebrow-light">The Ghar Shield approach</span><h2>Because home is more than <em>four walls.</em></h2><p>It’s where the everyday happens. We’re building a helpful place for homeowners to make sense of insurance questions, keep important property information together, and feel more confident about what to do next.</p><ul className="check-list"><li><CheckCircle2 /> Straightforward explanations</li><li><CheckCircle2 /> A thoughtful, human support experience</li><li><CheckCircle2 /> Tools to organize your home information</li></ul><a href="#/about" className="text-link">More about Ghar Shield <ArrowRight size={16} /></a></div></section>
    <section className="section steps-section"><div className="section-heading"><span className="eyebrow eyebrow-light">How it works</span><h2>One steady step<br /><em>at a time.</em></h2></div><div className="steps-grid">{[["01","Start with a question","Tell us what you’re trying to understand."],["02","Gather what matters","Keep property details and documents organized."],["03","Find your next step","Get practical guidance without the jargon."]].map(([n,t,d])=><article className="step-card" key={n}><span>{n}</span><h3>{t}</h3><p>{d}</p></article>)}</div></section>
    {approvedTestimonials.length>0&&<section className="section testimonial-section"><div className="section-heading"><span className="eyebrow eyebrow-light">Homeowner stories</span><h2>Words from our <em>community.</em></h2></div><div className="testimonial-grid">{approvedTestimonials.map((item,index)=><article className="testimonial-card" key={`${item.name}-${index}`}><p>“{item.quote}”</p><b>{item.name}</b></article>)}</div></section>}
    <section className="cta-band"><div><span className="eyebrow">Ready when you are</span><h2>Start with a little more clarity.</h2><p>Explore your options or talk with our support team.</p></div><div className="cta-buttons"><a className="button button-gold" href="#/quote">Explore a quote <ArrowRight size={16} /></a><a className="button button-outline-light" href="#/contact">Talk to our team</a></div></section>
    <InfoNotice>Insurance products are subject to approved policy wording, eligibility, exclusions, underwriting, and regulatory requirements.</InfoNotice>
  </>;
}
function AboutPage() {
  const {data}=useApiData("/content");
  const about=asContentRecord(data?.content?.about);
  return <><PageIntro eyebrow="ABOUT GHAR SHIELD" title={<>A safer feeling<br /><em>starts at home.</em></>} copy="Apke Ghar, Hamari Hifazat — your home, our care. We’re creating a more approachable way to understand home protection and get support." image={familyIllustration} />
    <section className="section about-story"><div className="about-mark"><Shield size={56} /><span>GHAR<br />SHIELD</span></div><div><span className="eyebrow eyebrow-light">Our purpose</span><h2>Home protection with a <em>human touch.</em></h2><p>{about.description||"Ghar Shield helps homeowners explore insurance options, organize essential property information, and get support when they need it. Our aim is to make the decisions and processes around protecting a home easier to understand."}</p><p>From learning about a published plan to submitting property or claim information, we bring useful steps together in one place. Our team reviews applications and claims in accordance with the applicable policy terms and eligibility requirements.</p><div className="mission-callout"><Sparkles size={19} /><span><b>Our promise</b><br />Apke Ghar, Hamari Hifazat.</span></div></div></section>
    <section className="values-section"><div className="section-heading"><span className="eyebrow eyebrow-light">What guides us</span><h2>Care in every <em>detail.</em></h2></div><div className="values-grid">{[[Heart,"Human first","We listen before we advise. Your situation deserves a thoughtful, personal response."],[FileText,"Plain language","We make information easier to follow, with clear policy terms and next steps."],[LockKeyhole,"Respect for privacy","We protect account and property information and use it to support your insurance requests."]].map(([I,t,d])=><article className="value-card" key={t}><I /><h3>{t}</h3><p>{d}</p></article>)}</div></section>
  </>;
}
function PlansPage() {
  const {data,loading,error}=useApiData("/policies");
  const plans=data?.policies||[];
  return <><PageIntro eyebrow="HOME INSURANCE" title={<>Cover for what<br /><em>feels like home.</em></>} copy="Review Ghar Shield's currently published home insurance products and coverage details." image={homeIllustration} /><section className="section plans-section"><div className="section-heading"><span className="eyebrow eyebrow-light">Available insurance plans</span><h2>Choose what fits your <em>household.</em></h2><p>Premiums and coverage details shown here are taken from the current published policy records.</p></div>{loading?<p className="loading-state" role="status">Loading available plans…</p>:error?<p className="feedback feedback-error" role="alert">{error}</p>:plans.length===0?<div className="empty-public"><ShieldCheck/><h3>No plans are currently published</h3><p>Please contact our team for current product availability.</p><a className="button button-outline" href="#/contact">Contact us</a></div>:<div className="plans-grid">{plans.map((plan,index)=>{const details=asContentRecord(plan.coverage_details);const items=Array.isArray(details?.benefits)?details.benefits:[];return <article className="plan-card" key={plan.id}><div className="plan-symbol"><House size={20}/></div><h3>{plan.name}</h3><p>{plan.description}</p><strong className="plan-price">PKR {Number(plan.annual_premium).toLocaleString("en-PK")} / year</strong><small>Annual premium · PKR</small><ul>{items.map((benefit,i)=><li key={`${plan.id}-${i}`}><Check size={15}/>{benefit}</li>)}</ul><a className="text-link" href={`#/plans/${plan.slug}`}>View plan details <ArrowRight size={15}/></a><a className={`button ${index===0?"button-gold":"button-outline"}`} href="#/apply">Apply for this plan <ArrowRight size={16}/></a></article>})}</div>}</section></>;
}
function PlanDetailPage({ slug,user }) {
  const {data,loading,error}=useApiData("/policies");
  const plan=(data?.policies||[]).find(item=>item.slug===slug);
  if(loading)return <p className="loading-state">Loading plan details…</p>;
  if(error)return <p className="feedback feedback-error" role="alert">{error}</p>;
  if(!plan)return <section className="empty-public"><ShieldCheck/><h1>Plan not found</h1><p>This product is not currently published.</p><a className="button button-outline" href="#/plans">View available plans</a></section>;
  const details=asContentRecord(plan.coverage_details);
  return <><PageIntro eyebrow="PLAN DETAILS" title={<>{plan.name}<br/><em>Home insurance.</em></>} copy={plan.description} image={homeIllustration}/><section className="section plan-detail"><div className="plan-detail-copy"><span className="eyebrow eyebrow-light">Published premium</span><h2>PKR {Number(plan.annual_premium).toLocaleString("en-PK")} <small>/ year</small></h2><p>Review the official policy wording, eligibility, exclusions and limits before applying.</p><a className="button button-primary" href={`#/apply?plan=${encodeURIComponent(plan.id)}`}>Apply for this plan <ArrowRight size={16}/></a></div><div className="portal-card"><h2>Coverage information</h2>{Array.isArray(details.benefits)&&details.benefits.length>0?<ul className="check-list">{details.benefits.map((benefit,index)=><li key={`${plan.id}-benefit-${index}`}><CheckCircle2/>{benefit}</li>)}</ul>:<p>Detailed coverage information is available in the policy wording.</p>}</div></section><div className="legal-note">Coverage is subject to the full policy wording, eligibility requirements, exclusions and underwriting approval.</div></>;
}
function QuotePage({ user }) {
  const [household,setHousehold]=useState("family");
  const [policyId,setPolicyId]=useState("");
  const [propertyId,setPropertyId]=useState("");
  const [feedback,setFeedback]=useState("");
  const [submitting,setSubmitting]=useState(false);
  const policiesState=useApiData("/policies"), propertiesState=useApiData("/properties");
  const availablePolicies=policiesState.data?.policies||[], properties=propertiesState.data?.properties||[];
  async function submit(event){
    event.preventDefault();setSubmitting(true);setFeedback("");
    try {const result=await apiRequest("/applications",{method:"POST",body:JSON.stringify({policy_id:policyId,property_id:propertyId,household_type:household})});setFeedback(`Your application was submitted. Reference: ${result.application.id}.`);}
    catch(error){setFeedback(error.message);}
    finally{setSubmitting(false);}
  }
  return <><PageIntro eyebrow="GET A QUOTE" title={<>Find the right cover<br /><em>for your home.</em></>} copy="Tell us who you’re protecting and which published plan you’re interested in. Our team will review your application." image={imageHome}/><section className="section form-layout"><div className="form-aside"><span className="eyebrow eyebrow-light">Plan application</span><h2>Let’s find your <em>starting point.</em></h2><p>Select a household type, one of your saved properties, and a published plan. Premiums are taken from the published policy record.</p><div className="safe-callout"><LockKeyhole size={17}/><span>Your application and property details are associated with your account.</span></div></div><form className="surface-form" onSubmit={submit}><h3>Your household</h3><label>Who are you looking to protect?<select value={household} onChange={e=>setHousehold(e.target.value)}><option value="single">Single person</option><option value="family">Family</option><option value="parents">Parents</option></select></label><label>Published insurance plan<select required value={policyId} onChange={e=>setPolicyId(e.target.value)}><option value="">Select a plan</option>{availablePolicies.map(plan=><option key={plan.id} value={plan.id}>{plan.name} · PKR {Number(plan.annual_premium).toLocaleString("en-PK")} / year</option>)}</select></label><label>Your property<select required value={propertyId} onChange={e=>setPropertyId(e.target.value)}><option value="">Select a property</option>{properties.map(property=><option key={property.id} value={property.id}>{property.nickname} · {property.city}</option>)}</select></label>{properties.length===0&&user&&<a className="text-link" href="#/property">Add your property details first <ArrowRight size={15}/></a>}{!user&&<p className="form-note">Sign in or create an account to submit an application.</p>}<Button type="submit" disabled={!user||!availablePolicies.length||!properties.length||submitting}>{submitting?"Submitting…":"Submit application"} <ArrowRight size={16}/></Button>{feedback&&<p className={`feedback ${feedback.startsWith("Your application")?"feedback-success":"feedback-error"}`} role="status">{feedback}</p>}{policiesState.error&&<p className="feedback feedback-error">{policiesState.error}</p>}{policiesState.data&&availablePolicies.length===0&&<p className="form-note">No published plans are available yet. Contact our team for assistance.</p>}{!user&&<a className="text-link" href="#/login">Sign in or create an account <ArrowRight size={14}/></a>}</form></section></>;
}
function PublicationsSection() {
  const {data,loading,error}=useApiData("/publications");
  const items=data?.items||[];
  const dateLabel=value=>value?new Date(value).toLocaleString():"";
  return <section className="publications-section">
    <div className="section-heading"><span className="eyebrow eyebrow-light">GHAR SHIELD UPDATES</span><h2>News & <em>events.</em></h2><p>Updates published by our team.</p></div>
    {loading?<p className="loading-state">Loading published updates…</p>:error?<p className="feedback feedback-error" role="alert">{error}</p>:items.length===0?<div className="empty-state"><FileText/><b>No updates published yet</b><span>Please check back for verified news and events.</span></div>:<div className="publication-grid">
      {items.map(item=><article className="publication-card" key={item.id}>
        {item.image_url&&<img src={item.image_url} alt="" loading="lazy"/>}
        <div><span className="eyebrow">{item.content_type==="event"?"EVENT":"NEWS"}</span><h3>{item.title}</h3><p>{item.summary}</p>
        {item.content_type==="event"&&item.event_start_at&&<small>{dateLabel(item.event_start_at)}{item.event_end_at?` – ${dateLabel(item.event_end_at)}`:""}</small>}
        {item.content_type==="post"?<details><summary>Read more</summary><p>{item.body}</p></details>:<p className="publication-event-details">{item.body}</p>}
        </div></article>)}
    </div>}
  </section>;
}
function ExplorePage() {
  const [activeFaq, setActiveFaq] = useState(0);
  const {data}=useApiData("/content");
  const storedFaqs=asContentRecord(data?.content?.faqs).items;
  const faqs=Array.isArray(storedFaqs)&&storedFaqs.length?storedFaqs.filter(item=>item&&typeof item.question==="string"&&typeof item.answer==="string").map(item=>[item.question,item.answer]):[["How can I review available home insurance plans?", "The Plans page lists products currently published by Ghar Shield. Review each plan’s premium, coverage details, eligibility and policy wording before applying."],["How do I submit an application?", "Create an account, save your property details, select a published plan and submit an application. You can follow its status from your account."],["How do I report a loss?", "Sign in and submit a claim for an active policy. Include the incident details and supporting documents requested by the claims team."],["How can I make an annual payment?", "After your application is approved, submit your transfer reference and receipt in your account. An administrator verifies the evidence before marking payment successful and issuing coverage."]];
  return <><PageIntro eyebrow="EXPLORE MORE" title={<>Good questions deserve<br /><em>clear answers.</em></>} copy="Useful ways to explore home protection, understand common steps, and find the right kind of support." image={imageFamily} /><section className="section explore-section"><div className="resource-grid">{[[FileCheck2,"Claims","Learn how to report a loss and provide supporting evidence.","/claims-info"],[Building2,"Your property","Keep your home details and supporting documents together.","/property"],[WalletCards,"Annual payments","Review payment records and receipts linked to your policy.","/payment"],[LifeBuoy,"Talk to our team","Share a question with our support team.","/contact"]].map(([I,t,d,h])=><a href={`#${h}`} className="resource-card" key={t}><span><I /></span><h3>{t}</h3><p>{d}</p><ArrowUpRight className="resource-arrow" /></a>)}</div></section><PublicationsSection/><section className="section explore-section"><div className="faq-wrap"><div><span className="eyebrow eyebrow-light">Common questions</span><h2>Here to make things <em>clearer.</em></h2></div><div className="faq-list">{faqs.map(([q,a],i)=><div className="faq-item" key={q}><button aria-expanded={activeFaq===i} onClick={()=>setActiveFaq(activeFaq===i?-1:i)}>{q}<ChevronDown className={activeFaq===i?"faq-open":""} size={19} /></button>{activeFaq===i&&<p>{a}</p>}</div>)}</div></div></section></>;
}
function ClaimsInfoPage() {
  return <><PageIntro eyebrow="CLAIMS SUPPORT" title={<>What to expect<br /><em>when reporting a loss.</em></>} copy="A clear overview of the information that helps the claims team review a covered event." image={imageFamily}/><section className="section values-section"><div className="section-heading"><span className="eyebrow eyebrow-light">Before you report</span><h2>Start with safety, then <em>the details.</em></h2></div><div className="values-grid">{[[Siren,"Prioritize safety","Contact local emergency services first if anyone is in danger. This website is not an emergency service."],[FileText,"Gather information","Note the incident date, affected property, what happened, and estimated loss if known."],[CloudUpload,"Provide evidence","Upload relevant photos, invoices or reports from your customer account. Accepted files are PDF, JPEG and PNG."]].map(([Icon,title,description])=><article className="value-card" key={title}><Icon/><h3>{title}</h3><p>{description}</p></article>)}</div><div className="claim-info-actions"><a className="button button-primary" href="#/login">Sign in to report a claim <ArrowRight size={16}/></a><a className="text-link" href="#/contact">Contact support</a></div></section><div className="legal-note">Claims are reviewed against the terms, limits, exclusions and eligibility conditions in the applicable issued policy. Submitting a claim is not a guarantee of payment.</div></>;
}
function ContactPage() {
  const [status, setStatus] = useState("idle");
  const [message, setMessage] = useState("");
  async function submit(e) {
    e.preventDefault(); setStatus("loading"); setMessage("");
    const form=e.currentTarget, values=Object.fromEntries(new FormData(form).entries());
    try {
      const result=await apiRequest("/contact",{method:"POST",body:JSON.stringify(values)});
      form.reset();setStatus("success");setMessage(result.message);
    } catch(error) { setStatus("error");setMessage(error.message||"The Ghar Shield API is unreachable. Please try again later."); }
  }
  return <><PageIntro eyebrow="CONTACT OUR TEAM" title={<>A question is a good<br /><em>place to start.</em></>} copy="Tell us what’s on your mind. We’ll help you understand the next step." /><section className="section form-layout"><div className="form-aside"><span className="eyebrow eyebrow-light">We’re listening</span><h2>Let’s talk about <em>what matters.</em></h2><p>Send a note to our support team. We’ll get back to you as soon as we can.</p><div className="contact-detail"><Mail size={18} /><span><small>Support inquiries</small><b>Use the secure contact form</b></span></div><div className="safe-callout"><ShieldCheck size={18} /><span>Don’t share bank details, passwords, or sensitive identification documents through this form.</span></div></div><form className="surface-form" onSubmit={submit}><label>Your name<input name="name" required minLength="2" maxLength="120" autoComplete="name" placeholder="Your full name" /></label><label>Email address<input name="email" type="email" required maxLength="254" autoComplete="email" placeholder="you@example.com" /></label><label>How can we help?<select name="topic" required defaultValue=""><option value="" disabled>Choose a topic</option><option>Understanding my coverage</option><option>Help with a claim</option><option>Protecting my property</option><option>Something else</option></select></label><label>Your message<textarea name="message" rows="4" required minLength="10" maxLength="2000" placeholder="Share a few details so we can point you in the right direction." /></label><Button type="submit" disabled={status==="loading"}>{status==="loading"?"Sending…":"Send a message"} <ArrowRight size={16} /></Button>{message&&<p className={`feedback feedback-${status}`} role="status">{message}</p>}<p className="form-note">Your message will be recorded securely for our support team.</p></form></section></>;
}
function PasswordInput({label,name,minLength,maxLength,autoComplete,placeholder,required}) {
  const [visible,setVisible]=useState(false);
  return <label className="password-field">{label}<span className="password-input-wrap"><input name={name} type={visible?"text":"password"} required={required} minLength={minLength} maxLength={maxLength} autoComplete={autoComplete} placeholder={placeholder}/><button type="button" className="password-toggle" onClick={()=>setVisible(value=>!value)} aria-label={`${visible?"Hide":"Show"} ${label.toLowerCase()}`} aria-pressed={visible}>{visible?<EyeOff size={16}/>:<Eye size={16}/>}</button></span></label>;
}
function AuthPage({ signup = false, adminLogin = false, onAuthenticated }) {
  const [error,setError]=useState("");
  const [submitting,setSubmitting]=useState(false);
  async function submit(e){
    e.preventDefault();setError("");setSubmitting(true);
    const form=e.currentTarget, values=Object.fromEntries(new FormData(form).entries());
    if(signup&&values.password!==values.confirm){setError("Those passwords don’t match. Please try again.");setSubmitting(false);return;}
    const payload=signup?{username:values.username,email:values.email,displayName:values.name,password:values.password}:{identifier:values.identifier,password:values.password};
    try {
      const response=await fetch(`${apiUrl}/api/v1/auth/${signup?"register":"login"}`,{method:"POST",credentials:"include",headers:{"Content-Type":"application/json"},body:JSON.stringify(payload)});
      const result=await response.json();
      if(!response.ok)throw new Error(result.message||"Your account request could not be completed.");
      onAuthenticated(result.user);
    } catch (requestError) { setError(requestError.message||"The account service is unavailable. Please try again."); }
    finally { setSubmitting(false); }
  }
  return <section className="auth-page"><div className="auth-visual" style={{backgroundImage:`linear-gradient(180deg,rgba(6,19,47,.12),rgba(6,19,47,.77)),url("${imageHome}")`}}><span className="eyebrow">{adminLogin?"GHAR SHIELD ADMINISTRATION":"A HOME FOR YOUR HOME DETAILS"}</span><h1>{adminLogin?<>Manage with<br/><em>confidence.</em></>:<>Feel a little more<br/><em>prepared.</em></>}</h1><p>{adminLogin?"Authorized administrator access to the Ghar Shield management workspace.":"Keep important details close and find your next step in one calm place."}</p></div><form className="auth-form" onSubmit={submit}><a href="#/" className="back-link"><ArrowLeft size={15} /> Back to Ghar Shield</a><Brand /><span className="eyebrow eyebrow-light">{signup?"CREATE YOUR ACCOUNT":adminLogin?"ADMINISTRATOR ACCESS":"WELCOME BACK"}</span><h2>{signup?"Make space for peace of mind.":adminLogin?"Sign in to the admin workspace.":"Sign in to your home hub."}</h2><p>{signup?"Create your homeowner account to manage your property information and requests.":adminLogin?"Use your configured administrator username or email and password.":"Access your saved home details and requests."}</p>{signup&&<><label>Full name<input name="name" required minLength="2" maxLength="120" autoComplete="name" placeholder="Your name" /></label><label>Username<input name="username" required minLength="3" maxLength="32" pattern="[A-Za-z0-9_]+" autoComplete="username" placeholder="Choose a username" /></label></>}{signup?<label>Email address<input name="email" type="email" required maxLength="254" autoComplete="email" placeholder="you@example.com" /></label>:<label>Username or email<input name="identifier" required minLength="3" maxLength="254" autoComplete="username" placeholder={adminLogin?"Administrator username or email":"Username or email"} /></label>}<PasswordInput key={signup?"signup-password":"login-password"} label="Password" name="password" required minLength={signup?12:1} maxLength={128} autoComplete={signup?"new-password":"current-password"} placeholder={signup?"At least 12 characters":adminLogin?"Administrator password":"Your password"}/>{signup&&<PasswordInput key="signup-confirm-password" label="Confirm password" name="confirm" required minLength={12} maxLength={128} autoComplete="new-password" placeholder="Enter your password again"/>}<Button disabled={submitting} type="submit">{submitting?"Please wait…":signup?"Create account":adminLogin?"Sign in to admin":"Sign in"} <ArrowRight size={16} /></Button>{error&&<p className="feedback feedback-error" role="alert">{error}</p>}{signup?<div className="auth-switch">Already have an account? <a href="#/login">Sign in</a></div>:!adminLogin&&<div className="auth-switch">New to Ghar Shield? <a href="#/register">Create account</a></div>}<p className="form-note">Use a unique password. Account security and access are managed by the Ghar Shield service.</p></form></section>;
}
function CustomerShell({ route, user, onLogout, children }) {
  const name=user?.display_name||"Homeowner";
  const links=[["Overview","/dashboard",LayoutDashboard],["My property","/property",House],["Claims","/claims",FileCheck2],["Annual payments","/payment",CreditCard]];
  return <div className="customer-area"><aside className="customer-sidebar"><Brand inverse /><div className="customer-greeting"><small>YOUR HOME HUB</small><b>Welcome, {name}</b><span>{user?.email}</span></div><nav>{links.map(([label,href,I])=><a key={href} className={route===href?"customer-active":""} href={`#${href}`}><I size={18} />{label}</a>)}</nav><div className="customer-side-bottom"><a href="#/contact"><LifeBuoy size={17} /> Contact support</a><button onClick={onLogout}><LogOut size={17} /> Sign out</button></div></aside><main className="customer-main"><div className="portal-top"><div><a href="#/" className="back-link"><ArrowLeft size={14}/> Back to website</a><span>Customer portal <b> / </b> {links.find(l=>l[1]===route)?.[0]||"Home"}</span></div><span className="avatar">{name.slice(0,1).toUpperCase()}</span></div><div className="portal-body">{children}</div></main></div>;
}
function CustomerDashboard({ user }) {
  const properties=useApiData("/properties"), claims=useApiData("/claims"), payments=useApiData("/payments"), applications=useApiData("/applications");
  const error=[properties,claims,payments,applications].find(item=>item.error)?.error;
  const propertyCount=properties.data?.properties?.length||0;
  const openClaims=(claims.data?.claims||[]).filter(claim=>!["approved","rejected","paid"].includes(claim.status)).length;
  const pendingPayments=(payments.data?.payments||[]).filter(payment=>payment.status==="pending"||payment.status==="overdue").length;
  return <><div className="portal-title-row"><div><span className="eyebrow eyebrow-light">YOUR HOME OVERVIEW</span><h1>Good to see you, {user?.display_name}.</h1><p>Your account information and requests, securely stored with Ghar Shield.</p></div><a className="button button-primary" href="#/property"><Plus size={16}/> Add property details</a></div>{error&&<p className="feedback feedback-error" role="alert">{error}</p>}{[properties,claims,payments,applications].some(item=>item.loading)&&<p className="loading-state" role="status">Loading your account information…</p>}<div className="metric-grid customer-metrics">{[[House,"Properties",String(propertyCount)],[ShieldCheck,"Applications",String(applications.data?.applications?.length||0)],[FileCheck2,"Open claims",String(openClaims)],[CreditCard,"Payments due",String(pendingPayments)]].map(([I,t,v])=><article className="metric-card" key={t}><span><I /></span><small>{t}</small><b>{v}</b></article>)}</div><div className="portal-columns"><section className="portal-card"><div className="card-title-row"><div><h2>Your next steps</h2><p>Manage your home and insurance requests.</p></div><Sparkles /></div>{[["01","Add your home details","Keep your property information up to date.","/property"],["02","Submit a claim","Report an insured loss and attach supporting documents.","/claims"],["03","Review annual payments","Check current payment status and receipts.","/payment"]].map(([n,t,d,h])=><a className="next-step" href={`#${h}`} key={n}><span className="next-number">{n}</span><span><b>{t}</b><small>{d}</small></span><ArrowRight size={16}/></a>)}</section><section className="portal-card home-summary"><img src={imageHome} alt="Home interior" /><span className="eyebrow eyebrow-light">HOMEOWNER RESOURCES</span><h2>Support, close at hand.</h2><p>Review your policy documents and reach our support team when you need help.</p><a className="text-link" href="#/contact">Contact support <ArrowRight size={15}/></a></section></div></>;
}
function UploadList({ onFiles, accept=".pdf,.png,.jpg,.jpeg" }) {
  const [files,setFiles]=useState([]);
  const [error,setError]=useState("");
  function change(e){const picked=Array.from(e.target.files||[]);const valid=picked.filter(f=>f.size<=5*1024*1024&&(/\.(pdf|png|jpe?g)$/i).test(f.name));setFiles(valid.map(f=>({name:f.name,size:(f.size/1024/1024).toFixed(2)})));onFiles?.(valid);setError(valid.length!==picked.length?"Use PDF, JPG, or PNG files up to 5 MB each.": "");}
  return <div className="upload-box"><label className="upload-target"><CloudUpload size={27}/><b>Choose files from your device</b><span>PDF, JPG or PNG · up to 5 MB each</span><input type="file" accept={accept} multiple onChange={change}/></label>{error&&<p className="upload-error" role="alert">{error}</p>}{files.length>0&&<div className="file-list">{files.map(f=><div key={f.name}><FileText size={16}/><span>{f.name}<small>{f.size} MB · private account document</small></span><CheckCircle2 size={16}/></div>)}</div>}</div>;
}
function PropertyPage() {
  const [saved,setSaved]=useState(false);
  const [files,setFiles]=useState([]);
  const [feedback,setFeedback]=useState("");
  const [saving,setSaving]=useState(false);
  const properties=useApiData("/properties");
  async function submit(event){
    event.preventDefault();setSaving(true);setFeedback("");
    const form=event.currentTarget, values=Object.fromEntries(new FormData(form).entries());
    let createdProperty=null;
    try {
      const result=await apiRequest("/properties",{method:"POST",body:JSON.stringify({...values,area_sqft:values.area_sqft||null})});
      createdProperty=result.property;
      for(const file of files){const body=new FormData();body.append("file",file);await apiRequest(`/properties/${result.property.id}/documents`,{method:"POST",body});}
      form.reset();setFiles([]);setSaved(true);
      setFeedback("Property details and selected documents were saved to your account.");
      properties.reload();
    } catch(error) {
      if(createdProperty) {
        setSaved(true);
        setFeedback(`Property details were saved, but a document could not be uploaded. You can try again from a new property submission or contact support. ${error.message}`);
        properties.reload();
      } else { setSaved(false);setFeedback(error.message); }
    }
    finally { setSaving(false); }
  }
  return <><div className="portal-title-row"><div><span className="eyebrow eyebrow-light">YOUR PROPERTY</span><h1>Keep home details together.</h1><p>Manage your property information and supporting documents.</p></div><House className="title-icon" /></div>{properties.error&&<p className="feedback feedback-error" role="alert">{properties.error}</p>}{properties.data?.properties?.map(property=><PropertyRecord key={property.id} property={property}/>)}<form className="portal-form" onSubmit={submit}><section className="portal-card"><h2>Property information</h2><div className="form-grid"><label>Property nickname<input name="nickname" required minLength="2" maxLength="80" placeholder="e.g. Our family home"/></label><label>Property type<select name="property_type" required defaultValue=""><option value="" disabled>Select type</option><option value="house">House</option><option value="apartment">Apartment</option><option value="other">Other</option></select></label><label>Street address<input name="address" required minLength="5" maxLength="255" autoComplete="street-address" placeholder="Street address"/></label><label>City<input name="city" required minLength="2" maxLength="80" placeholder="e.g. Karachi"/></label><label>Approximate area (sq. ft.)<input name="area_sqft" type="number" min="1" max="100000" placeholder="Optional"/></label></div><label>Notes about your home<textarea name="notes" rows="3" maxLength="1000" placeholder="Optional maintenance or property notes."/></label></section><section className="portal-card"><h2>Home documents</h2><p>Documents are encrypted before storage. Accepted types: PDF, JPEG, PNG, up to 5 MB each.</p><UploadList onFiles={setFiles}/></section><Button disabled={saving} type="submit"><Check size={16}/>{saving?"Saving…":"Save property details"}</Button>{feedback&&<p className={`feedback ${saved?"feedback-success":"feedback-error"}`} role={saved?"status":"alert"}>{feedback}</p>}</form></>;
}
function PropertyRecord({ property }) {
  const [files,setFiles]=useState([]),[saving,setSaving]=useState(false),[message,setMessage]=useState("");
  const documents=useApiData(`/properties/${property.id}/documents`);
  async function upload(event) {
    event.preventDefault();setSaving(true);setMessage("");
    try {
      for(const file of files){const body=new FormData();body.append("file",file);await apiRequest(`/properties/${property.id}/documents`,{method:"POST",body});}
      setFiles([]);setMessage("Documents uploaded.");documents.reload();
    } catch(error){setMessage(error.message);documents.reload();}
    finally{setSaving(false);}
  }
  return <section className="portal-card saved-property"><h2>{property.nickname}</h2><p>{property.address}, {property.city} · {property.property_type}{property.area_sqft?` · ${property.area_sqft} sq. ft.`:""}</p>{documents.error&&<p className="feedback feedback-error" role="alert">{documents.error}</p>}<div className="property-documents">{(documents.data?.documents||[]).map(document=><AdminDocument key={document.id} document={document}/>)}</div><form onSubmit={upload}><UploadList onFiles={setFiles}/><Button type="submit" disabled={!files.length||saving}>{saving?"Uploading…":"Upload supporting documents"}</Button>{message&&<p className="feedback" role="status">{message}</p>}</form></section>;
}
function ClaimsPage() {
  const [submitted,setSubmitted]=useState(false);
  const [files,setFiles]=useState([]);
  const [saving,setSaving]=useState(false);
  const [message,setMessage]=useState("");
  const [claimReference,setClaimReference]=useState("");
  const properties=useApiData("/properties"), issuedPolicies=useApiData("/issued-policies"), claims=useApiData("/claims");
  async function submit(event){
    event.preventDefault();setSaving(true);setMessage("");setClaimReference("");
    const form=event.currentTarget, values=Object.fromEntries(new FormData(form).entries());
    let createdClaim = null;
    try {
      const result=await apiRequest("/claims",{method:"POST",body:JSON.stringify({...values,estimated_loss:values.estimated_loss||null})});
      createdClaim=result.claim;
      setClaimReference(result.claim.reference_number);
      for(const file of files){const body=new FormData();body.append("file",file);await apiRequest(`/claims/${result.claim.id}/documents`,{method:"POST",body});}
      setSubmitted(true);setMessage("Your claim has been submitted. Our claims team will review it and contact you with any next steps.");
      form.reset();setFiles([]);
      claims.reload?.();
    } catch(error) {
      if(createdClaim) {
        setSubmitted(true);
        setMessage(`Your claim was received, but a supporting document could not be uploaded. Reference: ${createdClaim.reference_number}. Contact support to arrange secure submission of remaining evidence.`);
        claims.reload();
      } else setMessage(error.message);
    }
    finally { setSaving(false); }
  }
  const activePolicies=issuedPolicies.data?.policies||[];
  return <><div className="portal-title-row"><div><span className="eyebrow eyebrow-light">CLAIMS</span><h1>Report an insured loss.</h1><p>Submit incident details and supporting documents to your claims team.</p></div><FileCheck2 className="title-icon"/></div>{claims.error&&<p className="feedback feedback-error" role="alert">{claims.error}</p>}{(claims.data?.claims||[]).length>0&&<section className="portal-card claim-history"><h2>Your claims</h2>{claims.data.claims.map(claim=><ClaimHistoryItem key={claim.id} claim={claim}/>)}</section>}{submitted?<section className="portal-card claim-success"><span><CheckCircle2 size={28}/></span><h2>Claim received</h2><p>{message}</p><p>Reference number: <b>{claimReference}</b></p><Button variant="outline" onClick={()=>setSubmitted(false)}>Submit another claim</Button></section>:<div className="portal-columns"><form className="portal-form" onSubmit={submit}><section className="portal-card"><h2>Incident details</h2><p>Provide accurate information to help our claims team review your request.</p><div className="form-grid"><label>Insured property and policy<select name="issued_policy_id" required defaultValue=""><option value="" disabled>Select an active policy</option>{activePolicies.map(policy=><option key={policy.id} value={policy.id}>{policy.policy_number} · {policy.property_name}</option>)}</select></label><label>Date of incident<input name="incident_date" type="date" required max={new Date().toISOString().slice(0,10)}/></label><label>Incident type<select name="incident_type" required defaultValue=""><option value="" disabled>Select incident</option><option>Water damage</option><option>Storm damage</option><option>Fire or smoke</option><option>Theft</option><option>Other</option></select></label><label>Estimated loss (PKR)<input name="estimated_loss" type="number" min="0" max="1000000000" placeholder="Optional estimate"/></label></div><label>Describe the situation<textarea name="description" required minLength="20" maxLength="5000" rows="5" placeholder="Describe what happened, when you noticed it, and any immediate steps taken."/></label></section><section className="portal-card"><h2>Supporting documents</h2><p>Encrypted storage accepts PDF, JPEG, or PNG files up to 5 MB each.</p><UploadList onFiles={setFiles}/></section>{activePolicies.length===0&&<p className="feedback feedback-error" role="status">No active policy is available for this account. Contact customer support if you believe this is incorrect.</p>}{message&&<p className="feedback feedback-error" role="alert">{message}</p>}<Button type="submit" disabled={saving||activePolicies.length===0}>{saving?"Submitting…":"Submit claim"} <ArrowRight size={16}/></Button></form><aside className="portal-card guidance-card"><span className="guidance-icon"><Siren size={20}/></span><h2>First, make sure everyone is safe.</h2><p>For emergencies, contact local emergency services. This form is not an emergency service.</p><h3>Helpful information</h3><ul className="check-list"><li><CheckCircle2/> Note when the incident happened</li><li><CheckCircle2/> Photograph damage when safe</li><li><CheckCircle2/> Keep relevant receipts available</li><li><CheckCircle2/> Include a clear description of the loss</li></ul><small>Claim decisions are made by the authorized claims team in accordance with policy terms.</small></aside></div>}</>;
}
function PaymentPage() {
  const {data,loading,error,reload}=useApiData("/payments");
  const policies=useApiData("/issued-policies");
  const applicationsState=useApiData("/applications");
  const [printingReceipt,setPrintingReceipt]=useState("");
  const payments=data?.payments||[];
  const activePolicies=(policies.data?.policies||[]).filter(policy=>policy.status==="active");
  const approvedApplications=(applicationsState.data?.applications||[]).filter(application=>application.status==="approved"&&!application.issued_policy_id);
  const payableApplications=approvedApplications.filter(application=>!application.payment_status||application.payment_status==="rejected"||application.payment_status==="overdue");
  const payablePolicies=activePolicies.filter(policy=>{const dueDate=new Date(policy.coverage_ends).toISOString().slice(0,10);const current=payments.find(payment=>payment.issued_policy_id===policy.id&&new Date(payment.due_at).toISOString().slice(0,10)===dueDate);return !current||current.status==="rejected"||current.status==="overdue";});
  const pageError=error||policies.error||applicationsState.error;
  function printReceipt(paymentId){setPrintingReceipt(paymentId);requestAnimationFrame(()=>{window.print();setPrintingReceipt("");});}
  return <div className={`payment-page ${printingReceipt?"printing-receipt":""}`}><div className="portal-title-row"><div><span className="eyebrow eyebrow-light">ANNUAL PAYMENTS</span><h1>Payment history and receipts.</h1><p>Submit your annual premium for an approved application or an upcoming renewal.</p></div><CreditCard className="title-icon"/></div><InfoNotice>This portal does not process a charge. Submit your transaction reference and transfer receipt; an administrator verifies it. After the first premium is approved, an admin must also issue coverage.</InfoNotice>{loading||policies.loading||applicationsState.loading?<p className="loading-state" role="status">Loading your applications and payment records…</p>:pageError?<p className="feedback feedback-error" role="alert">{pageError}</p>:<>{payableApplications.length>0&&<section className="payment-records"><h2>Approved applications</h2>{payableApplications.map(application=>{const current=payments.find(payment=>payment.application_id===application.id);const policy={id:application.id,policy_name:application.policy_name,property_name:application.property_name,annual_premium:application.annual_premium};return <PaymentSubmissionCard key={application.id} policy={policy} payment={current} sourceType="application" sourceId={application.id} onSubmitted={()=>{reload();applicationsState.reload();}}/>})}</section>}{activePolicies.length>0&&<section className="payment-records"><h2>Issued policies</h2>{payablePolicies.length>0?payablePolicies.map(policy=>{const dueDate=new Date(policy.coverage_ends).toISOString().slice(0,10);const current=payments.find(payment=>payment.issued_policy_id===policy.id&&new Date(payment.due_at).toISOString().slice(0,10)===dueDate);return <PaymentSubmissionCard key={policy.id} policy={policy} payment={current} sourceType="issued_policy" sourceId={policy.id} onSubmitted={reload}/>;}):<p className="form-note">No renewal payment is currently awaiting submission.</p>}</section>}{activePolicies.length===0&&approvedApplications.length===0&&<section className="empty-public"><WalletCards/><h3>No payment is due</h3><p>Annual payment submission is available after your application is approved or a policy renewal is due.</p></section>}{payments.length>0&&<section className="payment-records payment-history-list"><h2>Payment history</h2>{payments.map(payment=><article className={`portal-card payment-record ${payment.status==="paid"?"receipt-card":""} ${printingReceipt===payment.id?"receipt-print-selected":""}`} key={payment.id}><div className="card-title-row"><div><span className="eyebrow eyebrow-light">{payment.reference_number}</span><h2>{payment.policy_name}</h2></div><Status>{payment.status}</Status></div><div className="receipt-line"><span>Transaction reference</span><b>{payment.provider_reference||"Not submitted"}</b></div><div className="receipt-line"><span>Annual premium</span><b>{payment.currency} {Number(payment.amount).toLocaleString("en-PK")}</b></div><div className="receipt-line"><span>Due date</span><b>{new Date(payment.due_at).toLocaleDateString()}</b></div>{payment.admin_note&&<p className={payment.status==="rejected"?"feedback feedback-error":"form-note"}>{payment.admin_note}</p>}{payment.status==="paid"&&<><div className="receipt-line"><span>Verified on</span><b>{payment.paid_at?new Date(payment.paid_at).toLocaleDateString():"—"}</b></div><InfoNotice>Verified payment receipt · {payment.reference_number}</InfoNotice><Button variant="outline" onClick={()=>printReceipt(payment.id)}><Download size={15}/> Print verified receipt</Button></>}</article>)}</section>}</>}</div>;
}
function PaymentSubmissionCard({ policy,payment,onSubmitted,sourceType="issued_policy",sourceId }) {
  const [file,setFile]=useState(null),[saving,setSaving]=useState(false),[message,setMessage]=useState(""),[error,setError]=useState("");
  const canSubmit=!payment||payment.status==="rejected"||payment.status==="overdue";
  async function submit(event) {
    event.preventDefault();setSaving(true);setError("");setMessage("");
    const form=new FormData(event.currentTarget);
    form.set(sourceType==="application"?"application_id":"issued_policy_id",sourceId||policy.id);
    if(file)form.set("file",file);
    try {
      const result=await apiRequest("/payments",{method:"POST",body:form});
      setFile(null);
      setMessage(result.message);
      onSubmitted();
    } catch(requestError){setError(requestError.message);}
    finally{setSaving(false);}
  }
  return <article className="portal-card payment-record">
    <div className="card-title-row"><div><span className="eyebrow eyebrow-light">{policy.policy_number||"APPROVED APPLICATION"}</span><h2>{policy.policy_name}{policy.property_name?` · ${policy.property_name}`:""}</h2></div><Status>{payment?.status||"payment due"}</Status></div>
    <div className="receipt-line"><span>Annual premium</span><b>PKR {Number(policy.annual_premium).toLocaleString("en-PK")}</b></div>
    {sourceType==="issued_policy"?<div className="receipt-line"><span>Renewal due</span><b>{new Date(policy.coverage_ends).toLocaleDateString()}</b></div>:<p className="form-note">The policy remains unissued until an administrator verifies this payment and issues coverage.</p>}
    {canSubmit?<form className="payment-submit-form" onSubmit={submit}>
      <label>Transaction reference<input name="provider_reference" required minLength="3" maxLength="120" placeholder="Reference shown by your payment provider"/></label>
      <label>Transfer receipt<input type="file" accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" required onChange={event=>setFile(event.target.files?.[0]||null)}/><small>PDF, JPEG or PNG · up to 5 MB</small></label>
      {error&&<p className="feedback feedback-error" role="alert">{error}</p>}
      <Button type="submit" disabled={saving||!file}>{saving?"Submitting evidence…":payment?"Resubmit payment evidence":"Submit payment evidence"} <ArrowRight size={15}/></Button>
    </form>:<><div className="receipt-line"><span>Transaction reference</span><b>{payment?.provider_reference||"—"}</b></div>{payment?.admin_note&&<p className="form-note">{payment.admin_note}</p>}{payment?.status==="paid"&&<div className="receipt-line"><span>Verified on</span><b>{payment.paid_at?new Date(payment.paid_at).toLocaleDateString():"—"}</b></div>}</>}
    {message&&<p className="feedback" role="status">{message}</p>}
  </article>;
}
function ClaimHistoryItem({ claim }) {
  const [files,setFiles]=useState([]),[saving,setSaving]=useState(false),[message,setMessage]=useState("");
  const details=useApiData(`/claims/${claim.id}`);
  async function upload(event) {
    event.preventDefault();setSaving(true);setMessage("");
    try {
      for(const file of files){const body=new FormData();body.append("file",file);await apiRequest(`/claims/${claim.id}/documents`,{method:"POST",body});}
      setFiles([]);setMessage("Evidence documents uploaded.");details.reload();
    } catch(error){setMessage(error.message);}
    finally{setSaving(false);}
  }
  return <article className="claim-history-item"><div className="receipt-line"><span>{claim.reference_number} · {claim.incident_type}</span><Status>{claim.status.replaceAll("_"," ")}</Status></div><p>{claim.property_name} · Reported {new Date(claim.incident_date).toLocaleDateString()}</p>{details.error&&<p className="feedback feedback-error" role="alert">{details.error}</p>}{details.data?.documents?.map(document=><AdminDocument key={document.id} document={document}/>)}<form onSubmit={upload}><UploadList onFiles={setFiles}/><Button type="submit" disabled={!files.length||saving}>{saving?"Uploading…":"Add evidence"}</Button>{message&&<p className="feedback" role="status">{message}</p>}</form></article>;
}

function AdminSidebar({ route, collapsed, setCollapsed, onLogout }) {
  return <aside className={`admin-sidebar ${collapsed?"sidebar-collapsed":""}`}><div className="admin-brand-row"><Brand inverse compact/><button title="Collapse sidebar" onClick={()=>setCollapsed(!collapsed)}><ChevronLeft size={18}/></button></div><div className="admin-mode">ADMIN WORKSPACE</div><nav>{adminSections.map(section=><div className="admin-nav-group" key={section.heading}><small>{section.heading}</small>{section.items.map(([label,href,I])=><a title={label} key={href} href={`#${href}`} className={route===href?"admin-active":""}><I size={17}/><span>{label}</span></a>)}</div>)}</nav><button className="admin-logout" onClick={onLogout}><LogOut size={17}/><span>Sign out</span></button></aside>;
}
function AdminHeader({ route, user }) {
  const [notice,setNotice]=useState(false);
  const current=adminSections.flatMap(s=>s.items).find(([,href])=>href===route)?.[0]||"Dashboard";
  return <header className="admin-header"><div><div className="breadcrumb">Workspace <ChevronRight size={13}/><b>{current}</b></div><h1>{current}</h1></div><div className="admin-header-actions"><button className="notification-button" title="Notifications" onClick={()=>setNotice(!notice)}><Bell size={18}/></button>{notice&&<div className="notification-pop"><b>Notifications</b><p>Notifications will appear here when an item requires attention.</p></div>}<span className="admin-avatar">{(user?.display_name||"GS").slice(0,2).toUpperCase()}</span><span className="admin-identity"><b>{user?.display_name||"Administrator"}</b><small>{user?.email}</small></span></div></header>;
}
function MetricCard({ Icon, label, value, note, variant="" }) {
  return <article className="admin-metric"><span className={`admin-metric-icon ${variant}`}><Icon size={19}/></span><small>{label}</small><b>{value}</b><span className="metric-foot">{note}</span></article>;
}
function SimpleChart({ values=[] }) {
  const maximum=Math.max(1,...values.map(item=>Number(item.amount)||0));
  if(!values.length||values.every(item=>Number(item.amount)===0))return <div className="empty-state"><Activity/><b>No paid revenue recorded</b><span>Monthly totals will appear after verified payment records exist.</span></div>;
  return <div className="chart-wrap" aria-label="Monthly paid revenue in PKR">{values.map(item=><div className="chart-column" key={`${item.month}-${item.amount}`}><b>{Number(item.amount).toLocaleString("en-PK")}</b><span><i style={{height:`${Math.max(4,(Number(item.amount)/maximum)*100)}%`}}/></span><small>{item.month}</small></div>)}</div>;
}
function AdminDashboard() {
  const {data,loading,error}=useApiData("/admin/reports");
  const metrics=data?.metrics;
  const statuses=data?.claim_statuses||{};
  const totalClaims=Object.values(statuses).reduce((sum,value)=>sum+Number(value||0),0);
  return <>{error&&<p className="feedback feedback-error" role="alert">{error}</p>}{loading?<p className="loading-state" role="status">Loading business records…</p>:metrics&&<><div className="admin-welcome"><div><span className="eyebrow eyebrow-light">{new Date().toLocaleDateString(undefined,{weekday:"long",year:"numeric",month:"long",day:"numeric"})}</span><h2>Welcome to your workspace.</h2><p>Current records from the GHAR SHIELD database.</p></div><button className="button button-outline" onClick={()=>window.print()}><Download size={15}/> Print overview</button></div><div className="admin-metric-grid"><MetricCard Icon={Users} label="Customers" value={metrics.customers} note="Active customer accounts"/><MetricCard Icon={ShieldCheck} label="Active policies" value={metrics.active_policies} note="Current issued cover" variant="gold"/><MetricCard Icon={ClipboardCheck} label="Pending applications" value={metrics.pending_applications} note={`${metrics.approved_applications} approved · ${metrics.rejected_applications} rejected`} variant="blue"/><MetricCard Icon={FileCheck2} label="Open claims" value={metrics.pending_claims} note="Awaiting review or information" variant="rose"/><MetricCard Icon={Banknote} label="Paid revenue" value={`PKR ${Number(metrics.paid_revenue).toLocaleString("en-PK")}`} note="Recorded paid transactions" variant="green"/></div><div className="admin-dashboard-grid"><section className="admin-card chart-card"><div className="admin-card-title"><div><h2>Revenue overview</h2><p>Recorded payments · PKR</p></div></div><SimpleChart values={data.monthly_revenue||[]}/></section><section className="admin-card"><div className="admin-card-title"><div><h2>Claims at a glance</h2><p>{totalClaims} claims in the database</p></div><a className="small-link" href="#/admin/claims">Review claims</a></div>{totalClaims===0?<div className="empty-state"><FileCheck2/><b>No claims recorded</b><span>Claim statuses will appear here.</span></div>:<div className="legend-list">{Object.entries(statuses).map(([status,count])=><span key={status}><i className="legend-dot dot-blue"/>{status.replaceAll("_"," ")}<b>{count}</b></span>)}</div>}</section><section className="admin-card activity-card"><div className="admin-card-title"><div><h2>Recent activity</h2><p>Latest recorded database events</p></div></div>{(data.recent_activity||[]).length?data.recent_activity.map((activity)=><div className="activity-row" key={`${activity.activity_type}-${activity.reference}`}><span><Activity size={17}/></span><div><b>{activity.activity_type} · {activity.summary}</b><small>{activity.reference}</small></div><time>{new Date(activity.occurred_at).toLocaleDateString()}</time></div>):<div className="empty-state"><Activity/><b>No recent activity</b><span>New applications, claims, payments and inquiries will appear here.</span></div>}</section></div></>}</>;
}

const sectionMeta = {
  customers:{title:"Customers",description:"Customer accounts, property details, policies and payment standing.",search:"Search name, email or account ID",columns:["Customer","Property","Policy","Annual payment","Status"]},
  policies:{title:"Insurance policies",description:"Published products and policy drafts stored in MySQL.",search:"Search plan name or description",columns:["Policy","Description","Annual premium","Status"]},
  applications:{title:"Applications",description:"Review submitted applications and record decisions with notes.",search:"Search applicant, email or plan",columns:["Applicant","Plan & property","Submitted","Status"]},
  claims:{title:"Claims",description:"Review submitted loss reports, evidence documents and claim status.",search:"Search reference, customer or incident",columns:["Claim reference","Customer","Incident","Reported","Status"]},
  payments:{title:"Payments",description:"Review customer payment references and encrypted transfer evidence before approving or rejecting.",search:"Search reference, customer or policy",columns:["Payment reference","Customer","Policy","Amount","Status"]},
  support:{title:"Support & inquiries",description:"Review inbound inquiries, save replies and update their status.",search:"Search customer, email or topic",columns:["Customer","Topic","Received","Replies","Status"]},
  staff:{title:"Admin & staff",description:"Administrator and staff accounts with assigned roles.",search:"Search name, email or role",columns:["Team member","Email","Role","Status"]}
};
function AdminTablePage({ section }) {
  const meta=sectionMeta[section], {data,loading,error,reload}=useApiData(`/admin/${section}`);
  const [query,setQuery]=useState(""),[filter,setFilter]=useState("all"),[page,setPage]=useState(1),[selected,setSelected]=useState(null),[detail,setDetail]=useState(null),[saving,setSaving]=useState(false),[feedback,setFeedback]=useState(""),[notice,setNotice]=useState("");
  const items=data?.items||[];
  function cells(item) {
    if(section==="customers")return [item.display_name, item.property_info||"—", item.policy_name||"—", item.payment_amount?`PKR ${Number(item.payment_amount).toLocaleString("en-PK")} · ${item.payment_status}`:item.payment_status||"No payment record", item.status];
    if(section==="policies")return [item.name,item.description,`PKR ${Number(item.annual_premium).toLocaleString("en-PK")} / year`,item.status];
    if(section==="applications")return [item.applicant_name,`${item.policy_name} · ${item.city} · Payment: ${item.payment_status||"not submitted"}`,new Date(item.submitted_at).toLocaleDateString(),item.status];
    if(section==="claims")return [item.reference_number,item.customer_name,`${item.incident_type} · ${item.property_name}`,new Date(item.incident_date).toLocaleDateString(),item.status];
    if(section==="payments")return [item.reference_number,item.customer_name,item.policy_name,`${item.currency} ${Number(item.amount).toLocaleString("en-PK")}`,item.status];
    if(section==="support")return [item.name,item.topic,new Date(item.created_at).toLocaleDateString(),String(item.reply_count),item.status.replaceAll("_"," ")];
    return [item.display_name||item.username,item.email,item.role,item.status];
  }
  const records=items.map(item=>({item,values:cells(item),status:item.status||""}));
  const filtered=records.filter(record=>`${record.values.join(" ")} ${Object.values(record.item).join(" ")}`.toLowerCase().includes(query.toLowerCase())&&(filter==="all"||(section==="staff"?record.item.role:record.status)===filter));
  const pageSize=8,pages=Math.max(1,Math.ceil(filtered.length/pageSize)),visible=filtered.slice((page-1)*pageSize,page*pageSize);
  async function openDetails(record) {
    setSelected({record,mode:"details"});setDetail(null);setFeedback("");
    if(["claims","applications","customers","support","payments"].includes(section)){
      const base=section==="support"?`/admin/inquiries/${record.item.id}`:section==="customers"?`/admin/customers/${record.item.id}`:section==="claims"?`/claims/${record.item.id}`:section==="payments"?`/admin/payments/${record.item.id}`:`/applications/${record.item.id}`;
      try {
        const result=await apiRequest(base);
        if(section==="applications"&&result.application?.property_id)result.documents=(await apiRequest(`/properties/${result.application.property_id}/documents`)).documents;
        setDetail(result);
      } catch(error){setFeedback(error.message);}
    } else setDetail({record:record.item});
  }
  async function saveDecision(event) {
    event.preventDefault();setSaving(true);setFeedback("");
    const form=new FormData(event.currentTarget), status=String(form.get("status")||""), note=String(form.get("note")||"").trim(), record=selected.record.item;
    try {
      let actionResult;
      if(section==="support"&&selected.mode==="reply"){
        actionResult=await apiRequest(`/admin/inquiries/${record.id}`,{method:"POST",body:JSON.stringify({reply:note})});
      } else {
        if((["approved","rejected","paid"].includes(status)||status==="disabled"||status==="inactive")&&!window.confirm(`Confirm ${status} for ${record.reference_number||record.applicant_name||record.display_name||record.name}?`))return;
        const path=section==="claims"?`/claims/${record.id}`:section==="applications"?`/applications/${record.id}`:section==="customers"?`/admin/customers/${record.id}`:section==="policies"?`/admin/policies/${record.id}`:section==="payments"?`/admin/payments/${record.id}`:`/admin/inquiries/${record.id}`;
        const payload={status,note};
        if(section==="policies"&&status==="published")payload.terms_approved=form.get("terms_approved")==="on";
        actionResult=await apiRequest(path,{method:"PATCH",body:JSON.stringify(payload)});
      }
      if(section==="payments")setNotice(actionResult.notification_sent===false?actionResult.message:"Payment review was saved.");
      setSelected(null);setDetail(null);reload();
    } catch(error){setFeedback(error.message);}
    finally{setSaving(false);}
  }
  async function createPolicy(event) {
    event.preventDefault();setSaving(true);setFeedback("");
    const form=new FormData(event.currentTarget);let coverage;
    try {
      coverage=JSON.parse(String(form.get("coverage_details")||"{}"));
      await apiRequest("/admin/policies",{method:"POST",body:JSON.stringify({name:form.get("name"),description:form.get("description"),annual_premium:form.get("annual_premium"),coverage_details:coverage})});
      setSelected(null);reload();
    } catch(error){setFeedback(error instanceof SyntaxError?"Coverage details must be valid JSON.":error.message);}
    finally{setSaving(false);}
  }
  async function updatePolicy(event) {
    event.preventDefault();setSaving(true);setFeedback("");
    const form=new FormData(event.currentTarget),record=selected.record.item;
    try {
      const coverage=JSON.parse(String(form.get("coverage_details")||"{}"));
      await apiRequest(`/admin/policies/${record.id}`,{method:"PUT",body:JSON.stringify({name:form.get("name"),description:form.get("description"),annual_premium:form.get("annual_premium"),coverage_details:coverage})});
      setSelected(null);reload();
    } catch(error){setFeedback(error instanceof SyntaxError?"Coverage details must be valid JSON.":error.message);}
    finally{setSaving(false);}
  }
  async function issueApplication(event) {
    event.preventDefault();
    if(!window.confirm("Issue this 12-month policy after confirming the payment and coverage date?"))return;
    setSaving(true);setFeedback("");
    const record=selected.record.item, coverageStarts=String(new FormData(event.currentTarget).get("coverage_starts")||"");
    try {
      const result=await apiRequest(`/admin/applications/${record.id}/issue`,{method:"POST",body:JSON.stringify({coverage_starts:coverageStarts})});
      setNotice(result.notification_sent===false?result.message:`Policy ${result.issued_policy.policy_number} was issued.`);
      setSelected(null);setDetail(null);reload();
    } catch(error){setFeedback(error.message);}
    finally{setSaving(false);}
  }
  const filters=section==="customers"?["all","active","disabled"]:section==="policies"?["all","draft","published","inactive"]:section==="applications"?["all","pending","under_review","approved","rejected"]:section==="claims"?["all","submitted","under_review","needs_information","approved","rejected","paid"]:section==="payments"?["all","pending","paid","rejected","overdue","cancelled"]:section==="support"?["all","open","in_progress","resolved"]:["all","admin","staff"];
  return <>
    <div className="list-heading"><div><span className="eyebrow eyebrow-light">DATABASE RECORDS</span><h2>{meta.title}</h2><p>{meta.description}</p></div>{section==="policies"&&<Button onClick={()=>setSelected({mode:"new"})}><Plus size={16}/> Create policy draft</Button>}</div>
    {notice&&["payments","applications"].includes(section)&&<p className="feedback" role="status">{notice}</p>}
    {section==="staff"&&<InfoNotice>Staff account provisioning requires a verified invitation and password-reset flow, which is not configured.</InfoNotice>}
    {error&&<p className="feedback feedback-error" role="alert">{error}</p>}
    {loading?<p className="loading-state" role="status">Loading {meta.title.toLowerCase()}…</p>:!error&&<section className="admin-card table-card">
      <div className="table-toolbar">
        <label className="search-field"><Search size={16}/><input aria-label={meta.search} value={query} onChange={event=>{setQuery(event.target.value);setPage(1);}} placeholder={meta.search}/></label>
        <label className="filter-field"><Filter size={15}/><select value={filter} onChange={event=>{setFilter(event.target.value);setPage(1);}}>{filters.map(value=><option value={value} key={value}>{value==="all"?"All records":value.replaceAll("_"," ")}</option>)}</select><ChevronDown size={13}/></label>
        <span className="demo-count"><SlidersHorizontal size={14}/>{filtered.length} records</span>
      </div>
      {visible.length?<div className="table-scroll"><table><thead><tr>{meta.columns.map(column=><th key={column}>{column}</th>)}<th>Actions</th></tr></thead><tbody>{visible.map(record=><tr key={record.item.id}>{record.values.map((value,index)=><td key={`${record.item.id}-${index}`}>{index===record.values.length-1?<Status>{String(value).replaceAll("_"," ")}</Status>:index===0?<button className="table-primary" onClick={()=>openDetails(record)}>{value}<small>{record.item.email||record.item.id}</small></button>:value}</td>)}<td><div className="row-actions"><button title="View record" onClick={()=>openDetails(record)}><Search size={15}/></button>{["claims","applications","customers","policies","support"].includes(section)||(section==="payments"&&record.status==="pending")?<button title="Update record status" onClick={()=>{setFeedback("");setSelected({record,mode:"status"});}}><Pencil size={15}/></button>:null}{section==="applications"&&record.status==="approved"&&record.item.payment_status==="paid"&&!record.item.issued_policy_id&&<button title="Issue policy after verifying payment" onClick={()=>{setFeedback("");setSelected({record,mode:"issue"});}}><ShieldCheck size={15}/></button>}{section==="support"&&<button title="Reply to inquiry" onClick={()=>{setFeedback("");setSelected({record,mode:"reply"});}}><MessageSquare size={15}/></button>}</div></td></tr>)}</tbody></table></div>:<div className="empty-state"><Search/><b>{query||filter!=="all"?"No matching records":"No records found"}</b><span>{query||filter!=="all"?"Adjust the search or status filter.":"Records will appear here when saved in the database."}</span></div>}
      <div className="table-pagination"><span>Showing {filtered.length?((page-1)*pageSize+1):0}–{Math.min(page*pageSize,filtered.length)} of {filtered.length} records</span><div><button disabled={page===1} onClick={()=>setPage(page-1)} aria-label="Previous page"><ChevronLeft size={16}/></button><span>Page {page} of {pages}</span><button disabled={page>=pages} onClick={()=>setPage(page+1)} aria-label="Next page"><ChevronRight size={16}/></button></div></div>
    </section>}
    {selected&&<div className="modal-backdrop" onClick={()=>setSelected(null)}><section className="admin-modal" onClick={event=>event.stopPropagation()}><button className="modal-close" onClick={()=>setSelected(null)} aria-label="Close"><X size={18}/></button><span className="eyebrow eyebrow-light">{meta.title}</span><h2>{selected.mode==="new"?"Create policy draft":selected.record?.values[0]}</h2>
      {selected.mode==="new"||selected.mode==="edit"?<form onSubmit={selected.mode==="new"?createPolicy:updatePolicy}><label>Policy name<input name="name" required minLength="3" maxLength="120" defaultValue={selected.mode==="edit"?selected.record.item.name:""}/></label><label>Description<textarea name="description" required minLength="40" maxLength="5000" rows="3" defaultValue={selected.mode==="edit"?selected.record.item.description:""}/></label><label>Annual premium (PKR)<input name="annual_premium" type="number" min="1" max="1000000000" required defaultValue={selected.mode==="edit"?selected.record.item.annual_premium:""}/></label><label>Coverage details (JSON)<textarea name="coverage_details" required rows="5" defaultValue={selected.mode==="edit"?JSON.stringify(asContentRecord(selected.record.item.coverage_details),null,2):'{"benefits":[]}'} /></label><p className="form-note">New products are saved as drafts. Published products can only be changed through a new draft and approval.</p>{feedback&&<p className="feedback feedback-error" role="alert">{feedback}</p>}<div className="modal-actions"><Button type="button" variant="outline" onClick={()=>setSelected(null)}>Cancel</Button><Button disabled={saving} type="submit">{saving?"Saving…":selected.mode==="new"?"Save draft":"Update draft"}</Button></div></form>:selected.mode==="issue"?<form onSubmit={issueApplication}><label>Coverage effective date<input name="coverage_starts" type="date" min={new Date().toISOString().slice(0,10)} defaultValue={new Date().toISOString().slice(0,10)} required/></label><InfoNotice>Coverage lasts 12 months. The end date is calculated automatically. The application must be approved and its annual premium must already be verified as paid.</InfoNotice>{feedback&&<p className="feedback feedback-error" role="alert">{feedback}</p>}<div className="modal-actions"><Button type="button" variant="outline" onClick={()=>setSelected(null)}>Cancel</Button><Button disabled={saving} type="submit">{saving?"Issuing…":"Issue policy"}</Button></div></form>:selected.mode==="details"?<><p><b>Record ID:</b> {selected.record.item.id}</p>{feedback&&<p className="feedback feedback-error" role="alert">{feedback}</p>}{detail?.payment&&<><p><b>Customer:</b> {detail.payment.customer_name} · {detail.payment.email}</p><p><b>Policy:</b> {detail.payment.policy_number||"Issued policy"} · {detail.payment.policy_name}</p><p><b>Transaction reference:</b> {detail.payment.provider_reference||"Not provided"}</p><p><b>Amount:</b> {detail.payment.currency} {Number(detail.payment.amount).toLocaleString("en-PK")}</p><p><b>Due date:</b> {new Date(detail.payment.due_at).toLocaleDateString()}</p><div className="evidence-list"><b>Transfer evidence</b>{detail.documents?.length?detail.documents.map(document=><AdminDocument key={document.id} document={document}/>):<p>No evidence documents have been uploaded.</p>}</div>{detail.payment.admin_note&&<p><b>Review note:</b> {detail.payment.admin_note}</p>}<h3>Review history</h3>{detail.history?.map((event,index)=><p key={`${event.created_at}-${index}`}>{event.actor_name}: {event.previous_status} → {event.next_status}{event.note?` · ${event.note}`:""}</p>)}</>}{detail?.claim&&<><p><b>Customer:</b> {detail.claim.customer_name} · <b>Property:</b> {detail.claim.property_name}</p><p><b>Incident:</b> {detail.claim.incident_type} · {new Date(detail.claim.incident_date).toLocaleDateString()}</p><p>{detail.claim.description}</p><p><b>Estimated loss:</b> {detail.claim.estimated_loss?`PKR ${Number(detail.claim.estimated_loss).toLocaleString("en-PK")}`:"Not provided"}</p><div className="evidence-list"><b>Submitted evidence</b>{detail.documents?.length?detail.documents.map(document=><AdminDocument key={document.id} document={document}/>):<p>No evidence documents have been uploaded.</p>}</div></>      }{detail?.application&&<><p><b>Applicant:</b> {detail.application.applicant_name} · {detail.application.email}</p><p><b>Property:</b> {detail.application.property_name}, {detail.application.city}</p><p><b>Plan:</b> {detail.application.policy_name} · {detail.application.household_type}</p><p><b>Annual premium:</b> PKR {Number(detail.application.annual_premium||0).toLocaleString("en-PK")} · <b>Payment:</b> {detail.application.payment_status||"Not submitted"}</p>{detail.application.issued_policy_id&&<p><b>Issued policy:</b> {detail.application.policy_number||detail.application.issued_policy_id} · {detail.application.policy_status}</p>}<p><b>Review notes:</b> {detail.application.admin_notes||"No review notes"}</p><div className="evidence-list"><b>Property documents</b>{detail.documents?.length?detail.documents.map(document=><AdminDocument key={document.id} document={document}/>):<p>No property documents have been uploaded.</p>}</div><InfoNotice>Coverage is activated only after an administrator verifies payment and explicitly issues the policy.</InfoNotice></>}{detail?.customer&&<><p><b>Email:</b> {detail.customer.email} · <b>Status:</b> {detail.customer.status}</p><h3>Properties</h3>{detail.properties?.map(item=><p key={item.id}>{item.nickname} · {item.address}, {item.city}</p>)}<h3>Applications & payments</h3>{detail.applications?.map(item=><p key={item.id}>{item.policy_name} · {item.status}</p>)}{detail.payments?.map(item=><p key={item.id}>{item.reference_number} · {item.currency} {item.amount} · {item.status}</p>)}</>}{detail?.inquiry&&<><p><b>From:</b> {detail.inquiry.name} · {detail.inquiry.email}</p><p><b>Topic:</b> {detail.inquiry.topic}</p><p>{detail.inquiry.message}</p><h3>Saved replies</h3>{detail.replies?.map(reply=><p key={reply.id}><b>{reply.author_name}</b>: {reply.body}</p>)}</>}{detail?.record&&Object.entries(detail.record).map(([key,value])=><p key={key}><b>{key.replaceAll("_"," ")}:</b> {String(value??"—")}</p>)}{!detail&&!feedback&&<p className="loading-state">Loading record details…</p>}<div className="modal-actions"><Button variant="outline" onClick={()=>setSelected(null)}>Close</Button>{["claims","applications"].includes(section)&&<Button onClick={()=>setSelected({...selected,mode:"status"})}>Review status</Button>}{section==="policies"&&selected.record.item.status==="draft"&&<Button onClick={()=>setSelected({...selected,mode:"edit"})}>Edit draft</Button>}{section==="payments"&&selected.record.item.status==="pending"&&<Button onClick={()=>setSelected({...selected,mode:"status"})}>Review payment</Button>}</div></>:<form onSubmit={saveDecision}><label>{selected.mode==="reply"?"Reply text":"Record status"}{selected.mode==="reply"?<textarea name="note" required maxLength="5000" rows="5"/>:<select name="status" defaultValue={section==="payments"?"":selected.record.item.status}>{section==="payments"?<><option value="" disabled>Choose an outcome</option><option value="paid">Approve and mark successful</option><option value="rejected">Reject payment</option></>:(section==="claims"?["submitted","under_review","needs_information","approved","rejected","paid"]:section==="applications"?["pending","under_review","approved","rejected"]:section==="customers"?["active","disabled"]:section==="policies"?["draft","published","inactive"]:["open","in_progress","resolved"]).map(value=><option value={value} key={value}>{value.replaceAll("_"," ")}</option>)}</select>}</label>{["claims","applications"].includes(section)&&<label>Review note<textarea name="note" required minLength="10" maxLength="1000" rows="4" placeholder="Record the reason for this review decision."/></label>}{section==="payments"&&<label>Admin review note<textarea name="note" maxLength="1000" rows="4" placeholder="Required when rejecting; explain what needs to be corrected."/></label>}{section==="policies"&&<label className="consent-row"><input name="terms_approved" type="checkbox"/><span>I confirm approved wording, premium, eligibility and exclusions have been reviewed.</span></label>}{section==="support"&&<p className="form-note">Replies are saved to the inquiry. Email delivery is not configured.</p>}{feedback&&<p className="feedback feedback-error" role="alert">{feedback}</p>}<div className="modal-actions"><Button type="button" variant="outline" onClick={()=>setSelected(null)}>Cancel</Button><Button disabled={saving||section==="payments"&&!(selected.record.item.status==="pending")} type="submit">{saving?"Saving…":selected.mode==="reply"?"Save reply":section==="payments"?"Confirm review":"Save changes"}</Button></div></form>}</section></div>}
  </>;
}
function AdminDocument({ document }) {
  const [preview,setPreview]=useState(null),[error,setError]=useState("");
  useEffect(()=>()=>{if(preview?.url)URL.revokeObjectURL(preview.url);},[preview]);
  async function openDocument(){
    setError("");
    try{
      const response=await fetch(`${apiUrl}/api/v1/documents/${document.id}`,{credentials:"include"});
      if(!response.ok){const result=await response.json();throw new Error(result.message||"Document could not be opened.");}
      const url=URL.createObjectURL(await response.blob());setPreview({url,type:document.mime_type});
    }catch(error){setError(error.message);}
  }
  return <div><FileText size={16}/><span>{document.original_name}<small>{(document.byte_size/1024).toFixed(0)} KB · {document.mime_type}</small></span><button type="button" onClick={openDocument}>Preview</button>{preview&&(preview.type==="application/pdf"?<iframe title={document.original_name} src={preview.url} className="document-frame"/>:<img className="document-image-preview" src={preview.url} alt={document.original_name}/>)}{error&&<small role="alert">{error}</small>}</div>;
}
function AdminPublicationManager() {
  const {data,loading,error,reload}=useApiData("/admin/publications");
  const [editing,setEditing]=useState(null),[newType,setNewType]=useState("post"),[saving,setSaving]=useState(false),[feedback,setFeedback]=useState("");
  const items=data?.items||[];
  async function savePublication(event) {
    event.preventDefault();setSaving(true);setFeedback("");
    const form=new FormData(event.currentTarget);
    const publication={
      content_type:editing?.content_type||newType,
      title:String(form.get("title")||"").trim(),
      slug:String(form.get("slug")||"").trim(),
      summary:String(form.get("summary")||"").trim(),
      body:String(form.get("body")||"").trim(),
      image_url:String(form.get("image_url")||"").trim(),
      event_start_at:String(form.get("event_start_at")||"")||null,
      event_end_at:String(form.get("event_end_at")||"")||null,
      status:String(form.get("status")||"draft")
    };
    try {
      if(editing?.status!=="published"&&publication.status==="published"&&!window.confirm("Publish this content on the public website?"))return;
      await apiRequest(editing?`/admin/publications/${editing.id}`:"/admin/publications",{
        method:editing?"PATCH":"POST",
        body:JSON.stringify(editing?publication:{...publication,status:"draft"})
      });
      setFeedback(editing?"Publication updated.":"Draft saved.");
      setEditing(null);reload();
    } catch(error){setFeedback(error.message);}
    finally{setSaving(false);}
  }
  async function changeStatus(item,status) {
    if(!window.confirm(status==="published"?"Publish this content on the public website?":"Archive this content? It will no longer appear publicly."))return;
    setFeedback("");
    try {
      await apiRequest(`/admin/publications/${item.id}`,{method:"PATCH",body:JSON.stringify({...item,status})});
      setFeedback(status==="published"?"Publication is live.":"Publication archived.");
      reload();
    } catch(error){setFeedback(error.message);}
  }
  const active=editing||{content_type:newType,status:"draft"};
  return <section className="admin-card publication-manager">
    <div className="admin-card-title"><div><h2>Posts & events</h2><p>Create database-backed updates. Only published items appear publicly.</p></div><div className="publication-create-actions"><Button type="button" variant="outline" onClick={()=>{setEditing(null);setNewType("post");}}>New post</Button><Button type="button" onClick={()=>{setEditing(null);setNewType("event");}}>New event</Button></div></div>
    {feedback&&<p className="feedback" role="status">{feedback}</p>}
    {error&&<p className="feedback feedback-error" role="alert">{error}</p>}
    {loading?<p className="loading-state">Loading posts and events…</p>:items.length===0?<div className="empty-state"><FileText/><b>No posts or events yet</b><span>Create a draft to start publishing updates.</span></div>:<div className="publication-admin-list">{items.map(item=><article key={item.id}><div><b>{item.title}</b><span>{item.content_type} · <Status>{item.status}</Status></span><small>{item.slug}</small></div><div className="row-actions"><button title="Edit publication" onClick={()=>{setNewType(item.content_type);setEditing(item);}}><Pencil size={15}/></button>{item.status!=="published"&&<button title="Publish" onClick={()=>changeStatus(item,"published")}><Check size={15}/></button>}{item.status!=="archived"&&<button title="Archive" onClick={()=>changeStatus(item,"archived")}><X size={15}/></button>}</div></article>)}</div>}
    {(!loading&&!error||editing)&&<form key={editing?.id||newType} className="publication-form settings-form" onSubmit={savePublication}>
      <h3>{editing?`Edit ${editing.content_type}`:`Create ${newType}`}</h3>
      <label>Title<input name="title" required minLength="3" maxLength="180" defaultValue={editing?.title||""}/></label>
      <label>URL slug<input name="slug" maxLength="200" placeholder="Generated from the title if blank" defaultValue={editing?.slug||""}/></label>
      <label>Summary<textarea name="summary" required minLength="10" maxLength="500" rows="2" defaultValue={editing?.summary||""}/></label>
      <label>Full content<textarea name="body" required minLength="20" maxLength="20000" rows="6" defaultValue={editing?.body||""}/></label>
      <label>Cover image URL (HTTPS)<input name="image_url" type="url" maxLength="2048" placeholder="https://…" defaultValue={editing?.image_url||""}/></label>
      {active.content_type==="event"&&<><label>Event starts<input name="event_start_at" type="datetime-local" required defaultValue={editing?.event_start_at?String(editing.event_start_at).replace(" ","T").slice(0,16):""}/></label><label>Event ends<input name="event_end_at" type="datetime-local" defaultValue={editing?.event_end_at?String(editing.event_end_at).replace(" ","T").slice(0,16):""}/></label></>}
      {editing&&<label>Publishing status<select name="status" defaultValue={editing.status}><option value="draft">Draft</option><option value="published">Published</option><option value="archived">Archived</option></select></label>}
      <p className="form-note">Posts and events are saved in MySQL. Do not publish unverified insurance terms or event details.</p>
      <div className="modal-actions">{editing&&<Button type="button" variant="outline" onClick={()=>setEditing(null)}>Cancel edit</Button>}<Button type="submit" disabled={saving}>{saving?"Saving…":editing?"Save changes":`Save ${newType} draft`}</Button></div>
    </form>}
  </section>;
}
function AdminContentPage({ section }) {
  const [saved,setSaved]=useState(false),[error,setError]=useState("");
  const {data,loading,error:loadError,reload}=useApiData(section==="content"?"/admin/content":section==="settings"?"/admin/settings":"/admin/reports");
  if(loadError)return <><div className="list-heading"><div><span className="eyebrow eyebrow-light">DATABASE RECORDS</span><h2>{section==="content"?"Website content":section==="settings"?"Settings":"Reports & analytics"}</h2><p>The requested data could not be loaded.</p></div><Button variant="outline" onClick={reload}>Retry</Button></div><p className="feedback feedback-error" role="alert">{loadError}</p></>;
  if(section==="reports")return <><div className="list-heading"><div><span className="eyebrow eyebrow-light">BUSINESS INTELLIGENCE</span><h2>Reports & analytics</h2><p>Revenue, account and claims figures from recorded database activity.</p></div><button className="button button-outline" onClick={()=>window.print()}><Download size={15}/> Print report</button></div>{loading?<p className="loading-state">Loading report data…</p>:error?<p className="feedback feedback-error">{error}</p>:<><div className="admin-metric-grid"><MetricCard Icon={Banknote} label="Paid revenue" value={`PKR ${Number(data.metrics.paid_revenue).toLocaleString("en-PK")}`} note="Recorded payments"/><MetricCard Icon={Users} label="Customers" value={data.metrics.customers} note="Active accounts" variant="gold"/><MetricCard Icon={ShieldCheck} label="Active policies" value={data.metrics.active_policies} note="Currently in force" variant="blue"/><MetricCard Icon={FileCheck2} label="Pending claims" value={data.metrics.pending_claims} note="Awaiting review" variant="rose"/></div><section className="admin-card chart-card"><div className="admin-card-title"><div><h2>Monthly paid revenue</h2><p>Recorded payment data · PKR</p></div></div><SimpleChart values={data.monthly_revenue||[]}/></section></>}</>;
  if(section==="settings")return <><div className="list-heading"><div><span className="eyebrow eyebrow-light">SYSTEM</span><h2>Settings</h2><p>Administrator profile and account security settings.</p></div></div>{loading?<p className="loading-state">Loading account settings…</p>:error?<p className="feedback feedback-error">{error}</p>:<section className="admin-card settings-form"><h3>Administrator profile</h3><p><b>Name:</b> {data.settings.display_name}</p><p><b>Username:</b> {data.settings.username}</p><p><b>Email:</b> {data.settings.email}</p><InfoNotice>Password changes and notification preferences require secure account-management endpoints and are not enabled.</InfoNotice></section>}</>;
  let contents={};for(const item of data?.items||[])contents[item.content_key]=asContentRecord(item.content_value);
  async function saveContent(event){
    event.preventDefault();setSaved(false);setError("");
    const values=Object.fromEntries(new FormData(event.currentTarget).entries());
    try{
      let faqItems,testimonialItems;
      try{faqItems=JSON.parse(values.faqs_json);testimonialItems=JSON.parse(values.testimonials_json);}catch{throw new Error("FAQs and testimonials must be valid JSON arrays.");}
      if(!Array.isArray(faqItems)||faqItems.length>30||faqItems.some(item=>typeof item?.question!=="string"||!item.question.trim()||typeof item?.answer!=="string"||!item.answer.trim()))throw new Error("Enter up to 30 FAQ objects with question and answer text.");
      if(!Array.isArray(testimonialItems)||testimonialItems.length>30||testimonialItems.some(item=>typeof item?.name!=="string"||!item.name.trim()||typeof item?.quote!=="string"||!item.quote.trim()||typeof item.approved!=="boolean"))throw new Error("Enter up to 30 testimonial objects with name, quote, and an approved boolean.");
      await apiRequest("/admin/content",{method:"PUT",body:JSON.stringify({home:{...contents.home,hero_headline:values.hero_headline,hero_description:values.hero_description},about:{...contents.about,description:values.about_description},services:{...contents.services,description:values.services_description},faqs:{items:faqItems},testimonials:{items:testimonialItems}})});
      setSaved(true);reload();
    }catch(error){setError(error.message);}
  }
  return <><div className="list-heading"><div><span className="eyebrow eyebrow-light">BUSINESS</span><h2>Website content</h2><p>Edit content stored in the website content table.</p></div></div>{loading?<p className="loading-state">Loading saved content…</p>:error?<p className="feedback feedback-error" role="alert">{error}</p>:<div className="admin-dashboard-grid"><form className="admin-card settings-form" onSubmit={saveContent}><label>Homepage headline<input name="hero_headline" required maxLength="180" defaultValue={contents.home?.hero_headline||""}/></label><label>Homepage description<textarea name="hero_description" required minLength="20" maxLength="2000" defaultValue={contents.home?.hero_description||""}/></label><label>About section<textarea name="about_description" required minLength="20" maxLength="5000" defaultValue={contents.about?.description||""}/></label><label>Services section<textarea name="services_description" required minLength="20" maxLength="5000" defaultValue={contents.services?.description||""}/></label><label>FAQs (JSON array)<textarea name="faqs_json" required minLength="2" rows="8" defaultValue={JSON.stringify(contents.faqs?.items||[],null,2)}/></label><label>Testimonials (JSON array)<textarea name="testimonials_json" required minLength="2" rows="8" defaultValue={JSON.stringify(contents.testimonials?.items||[],null,2)}/></label><p className="form-note">Each FAQ uses question and answer text. Each testimonial uses name, quote, and approved (true/false); only approved testimonials appear publicly.</p><Button type="submit"><Check size={15}/> Save website content</Button>{saved&&<p className="feedback feedback-success" role="status">Content saved to the database.</p>}{error&&<p className="feedback feedback-error" role="alert">{error}</p>}</form><section className="admin-card settings-side"><span className="guidance-icon"><LockKeyhole size={21}/></span><h3>Publishing and media</h3><p>Changes are saved to MySQL. Add only approved business information and verified testimonials; image uploads are not managed here.</p></section></div>}</>;
}
function AdminApp({ route,user,onLogout }) {
  const [collapsed,setCollapsed]=useState(false);
  const section=route.split("/")[2]||"dashboard";
  return <div className={`admin-app ${collapsed?"admin-collapsed":""}`}><AdminSidebar route={route} collapsed={collapsed} setCollapsed={setCollapsed} onLogout={onLogout}/><main className="admin-main"><AdminHeader route={route} user={user}/><div className="admin-content">{section==="content"?<><AdminContentPage key="content" section="content"/><AdminPublicationManager/></>:section==="dashboard"?<AdminDashboard/>:sectionMeta[section]?<AdminTablePage key={section} section={section}/>:<AdminContentPage key={section} section={section}/>}<div className="admin-footer">GHAR SHIELD ADMINISTRATION</div></div></main></div>;
}
function RouteContent({ route,user,authLoading,authError,onAuthenticated,onLogout }) {
  if(route==="/admin/login")return <AuthPage adminLogin onAuthenticated={onAuthenticated}/>;
  if(route==="/login"||route==="/register")return <AuthPage signup={route==="/register"} onAuthenticated={onAuthenticated}/>;
  if(isAdminRoute(route)){
    if(authLoading)return <p className="loading-state">Checking administrator access…</p>;
    if(!user||user.role!=="admin")return <section className="access-denied"><Shield/><h1>Administrator sign-in required</h1><p>{authError||"Sign in with an administrator account to access this workspace."}</p><a className="button button-primary" href="#/admin/login">Administrator sign in</a></section>;
    return <AdminApp route={route} user={user} onLogout={onLogout}/>;
  }
  if(["/dashboard","/property","/claims","/payment"].includes(route)){
    if(authLoading)return <p className="loading-state">Checking your account…</p>;
    if(!user)return <section className="access-denied"><Shield/><h1>Sign in to continue</h1><p>{authError||"This page is available to signed-in Ghar Shield customers."}</p><a className="button button-primary" href="#/login">Sign in</a></section>;
    if(user.role!=="customer")return <section className="access-denied"><Shield/><h1>Customer account required</h1><p>Sign in with a customer account to manage property and claim information.</p><a className="button button-primary" href="#/login">Sign in</a></section>;
    const page=route==="/dashboard"?<CustomerDashboard user={user}/>:route==="/property"?<PropertyPage/>:route==="/claims"?<ClaimsPage/>:<PaymentPage/>;
    return <CustomerShell route={route} user={user} onLogout={onLogout}>{page}</CustomerShell>;
  }
  if(route.startsWith("/plans/"))return <PlanDetailPage slug={decodeURIComponent(route.slice("/plans/".length))}/>;
  switch(route){
    case "/about":return <AboutPage/>;
    case "/plans":return <PlansPage/>;
    case "/quote":case "/apply":return <QuotePage user={user}/>;
    case "/explore":return <ExplorePage/>;
    case "/claims-info":return <ClaimsInfoPage/>;
    case "/contact":return <ContactPage/>;
    case "/":default:return <HomePage/>;
  }
}
function App() {
  const [route,setRoute]=useState(routeNow);
  const [health,setHealth]=useState("checking");
  const [user,setUser]=useState(null),[authLoading,setAuthLoading]=useState(true),[authError,setAuthError]=useState("");
  useEffect(()=>{const update=()=>setRoute(routeNow());window.addEventListener("hashchange",update);return()=>window.removeEventListener("hashchange",update);},[]);
  useEffect(()=>{
    let active=true;
    const checkHealth=async()=>{
      try {
        const response=await fetch(`${apiUrl}/api/v1/health`,{cache:"no-store"});
        const data=await response.json();
        if(active)setHealth(data.database||"unavailable");
      } catch {
        if(active)setHealth("unavailable");
      }
    };
    checkHealth();
    const interval=setInterval(checkHealth,15000);
    return()=>{active=false;clearInterval(interval);};
  },[]);
  useEffect(()=>{let active=true;fetch(`${apiUrl}/api/v1/auth/me`,{credentials:"include"}).then(async response=>{const result=await response.json();if(!response.ok&&response.status!==401)throw new Error(result.message||"Your account could not be checked.");return response.status===401?null:result.user}).then(current=>{if(active){setUser(current);setAuthError("");setAuthLoading(false)}}).catch(error=>{if(active){setAuthError(error.message);setAuthLoading(false)}});return()=>{active=false}},[]);
  function authenticated(current){setUser(current);setAuthError("");go(current.role==="admin"?"/admin/dashboard":"/dashboard");}
  async function logout(){try{await apiRequest("/auth/logout",{method:"POST"});setUser(null);setAuthError("");go("/");}catch(error){setAuthError(error.message);}}
  const authPage=route==="/login"||route==="/register";
  return <div className="app-shell">{!isAdminRoute(route)&&!["/dashboard","/property","/claims","/payment"].includes(route)&&!authPage&&<PublicNav route={route}/>}<RouteContent route={route} user={user} authLoading={authLoading} authError={authError} onAuthenticated={authenticated} onLogout={logout}/>{!isAdminRoute(route)&&!["/dashboard","/property","/claims","/payment"].includes(route)&&!authPage&&<Footer/>}{!isAdminRoute(route)&&<span className={`api-status api-${health}`} title={`MySQL API: ${health}`}><i/>{health==="online"?"API connected":health==="checking"?"Connecting…":"API unavailable"}</span>}</div>;
}

export default App;
