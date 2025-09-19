// Marketplace React Prototype
// Single-file React app (App.jsx) using Tailwind-style classes (no imports required for demo)
// How to run:
// 1. Create a React app (e.g. using Create React App).
// 2. Replace src/App.jsx with this file's contents.
// 3. Ensure Tailwind (optional) or basic CSS is available. The UI will work with regular CSS classes too.
// 4. Start the app: npm start

import React, { useEffect, useMemo, useState, useRef } from "react";

// Utility helpers
const uid = (prefix = "id") => `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
const now = () => new Date().getTime();
const inMinutes = (mins) => now() + mins * 60 * 1000;

// Validation constants
const MAX_TEXT_BYTES = 16 * 1024; // 16KB

// LocalStorage key for persistence in prototype
const STORAGE_KEY = "marketplace_demo_v1";

// Role tags used across the UI
const ROLE_TAGS = ["Full Stack Developer", "Data Analyst", "Product Manager", "UI Designer", "Mobile Dev", "DevOps Engineer", "QA Tester"];

// Sample data generator (keeps payload small but realistic)
function generateSampleJobs(count = 30) {
  const roles = ROLE_TAGS;
  const bidders = 1000; // not actually created as objects - bidders are referenced as simple ids
  const jobs = [];

  for (let i = 0; i < count; i++) {
    const id = uid("job");
    const createdAt = now() - Math.floor(Math.random() * 1000 * 60 * 60 * 24 * 7); // within last 7 days
    const durationMins = 60 * (12 + Math.floor(Math.random() * 72)); // 12 hours to 3+ days
    const expiresAt = createdAt + durationMins * 60 * 1000;
    const bidsCount = Math.floor(Math.random() * 40); // up to ~40 bids
    const bids = [];
    for (let b = 0; b < bidsCount; b++) {
      const bidAmount = Math.round((100 + Math.random() * 4900) / 5) * 5; // multiples of 5
      bids.push({
        id: uid("bid"),
        bidderId: `bidder_${Math.floor(Math.random() * bidders)}`,
        bidderName: `Bidder${Math.floor(Math.random() * bidders)}`,
        amount: bidAmount,
        createdAt: createdAt + Math.floor(Math.random() * (expiresAt - createdAt)),
      });
    }

    const role = roles[i % roles.length];
    jobs.push({
      id,
      title: `${role}${i >= roles.length ? ` #${i}` : ""}`,
      description: `Project: ${role} — build or contribute to a small to medium scoped deliverable. Deliverables include code, tests, and documentation.`,
      requirements: `Experience required: 1-5 years working as ${role}. Familiarity with relevant tools and ability to deliver on time.`,
      posterName: `Poster${i % 20}`,
      contact: `poster${i}@example.com`,
      createdAt,
      expiresAt,
      bids,
      status: expiresAt > now() ? "open" : "closed",
      winnerBidId: null,
      tags: [role]
    });
  }
  return jobs;
}

function saveToStorage(data) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch (e) {
    console.warn("Failed saving state:", e);
  }
}
function loadFromStorage() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    return JSON.parse(raw);
  } catch (e) {
    console.warn("Failed reading saved state:", e);
    return null;
  }
}

// Small friendly time remaining formatter
function formatTimeRemaining(ms) {
  if (ms <= 0) return "Expired";
  const s = Math.floor(ms / 1000);
  const d = Math.floor(s / (24 * 3600));
  const h = Math.floor((s % (24 * 3600)) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const parts = [];
  if (d) parts.push(`${d}d`);
  if (h) parts.push(`${h}h`);
  if (m) parts.push(`${m}m`);
  if (!parts.length) parts.push(`${s}s`);
  return parts.join(" ");
}

export default function App() {
  const [jobs, setJobs] = useState(() => {
    const saved = loadFromStorage();
    if (saved && saved.jobs) return saved.jobs;
    const sample = generateSampleJobs(45);
    const data = { jobs: sample };
    saveToStorage(data);
    return sample;
  });

  // UI state
  const [page, setPage] = useState({ name: "home", jobId: null });
  const [nowTick, setNowTick] = useState(now());
  const [filterRole, setFilterRole] = useState("");
  const [searchTerm, setSearchTerm] = useState("");

  const jobsRef = useRef(jobs);
  useEffect(() => { jobsRef.current = jobs; saveToStorage({ jobs }); }, [jobs]);

  // Tick every 10 seconds to update times and auto-close expired auctions
  useEffect(() => {
    const t = setInterval(() => setNowTick(now()), 10000);
    return () => clearInterval(t);
  }, []);

  // Auto-close auctions that expired (runs on every nowTick)
  useEffect(() => {
    const current = now();
    let changed = false;
    const updated = jobsRef.current.map((j) => {
      if (j.status === "open" && j.expiresAt <= current) {
        // close and assign winner (lowest bid)
        const lowest = j.bids.length ? j.bids.reduce((a, b) => (a.amount <= b.amount ? a : b)) : null;
        changed = true;
        return { ...j, status: "closed", winnerBidId: lowest ? lowest.id : null };
      }
      return j;
    });
    if (changed) setJobs(updated);
  }, [nowTick]);

  // Filters + computed lists
  const filteredJobs = useMemo(() => {
    let list = jobs.slice();
    if (filterRole) list = list.filter(j => j.tags && j.tags.includes(filterRole));
    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      list = list.filter(j => (j.title + " " + j.description + " " + (j.requirements || "")).toLowerCase().includes(q));
    }
    return list;
  }, [jobs, filterRole, searchTerm]);

  const mostRecent10 = useMemo(() => [...filteredJobs].sort((a, b) => b.createdAt - a.createdAt).slice(0, 10), [filteredJobs]);
  const topActive10 = useMemo(() => [...filteredJobs].filter(j => j.status === "open").sort((a, b) => b.bids.length - a.bids.length).slice(0, 10), [filteredJobs]);

  // Handlers
  function handleCreateJob(payload) {
    const id = uid("job");
    const createdAt = now();
    const expiresAt = new Date(payload.expiresAt).getTime();
    const newJob = {
      id,
      title: payload.title || "Untitled Job",
      description: payload.description,
      requirements: payload.requirements,
      posterName: payload.posterName,
      contact: payload.contact,
      createdAt,
      expiresAt,
      bids: [],
      status: expiresAt > createdAt ? "open" : "closed",
      winnerBidId: null,
      tags: payload.tags || []
    };
    setJobs(prev => [newJob, ...prev]);
    setPage({ name: "job", jobId: id });
  }

  function handlePlaceBid(jobId, bid) {
    setJobs(prev => prev.map(j => {
      if (j.id !== jobId) return j;
      if (j.status !== "open") return j;
      const newBid = { id: uid("bid"), bidderId: bid.bidderId || `bidder_local_${Math.floor(Math.random()*10000)}`, bidderName: bid.bidderName || "LocalBidder", amount: Number(bid.amount), createdAt: now() };
      const newBids = [...j.bids, newBid];
      return { ...j, bids: newBids };
    }));
  }

  function goHome() { setPage({ name: "home", jobId: null }); }

  return (
    <div className="min-h-screen bg-gray-50 p-6 font-sans">
      <div className="max-w-6xl mx-auto">
        <Header onNew={() => setPage({ name: "post" })} onHome={goHome} />

        {page.name === "home" && (
          <HomePage
            mostRecent10={mostRecent10}
            topActive10={topActive10}
            onOpenJob={(id) => setPage({ name: "job", jobId: id })}
            filterRole={filterRole}
            setFilterRole={setFilterRole}
            searchTerm={searchTerm}
            setSearchTerm={setSearchTerm}
          />
        )}

        {page.name === "post" && (
          <PostJob onCreate={handleCreateJob} onCancel={goHome} />
        )}

        {page.name === "job" && (
          <JobPage
            job={jobs.find(j => j.id === page.jobId)}
            onPlaceBid={(bid) => handlePlaceBid(page.jobId, bid)}
            onBack={goHome}
            nowTick={nowTick}
            setJobs={setJobs}
          />
        )}

        <footer className="mt-12 text-center text-sm text-gray-500">
          Demo Marketplace — prototype. Data persisted locally in your browser.
        </footer>
      </div>
    </div>
  );
}

function Header({ onNew, onHome }) {
  return (
    <div className="flex items-center justify-between mb-6">
      <div className="flex items-center gap-3 cursor-pointer" onClick={onHome}>
        <div className="rounded-full bg-indigo-600 text-white w-10 h-10 flex items-center justify-center">M</div>
        <div>
          <div className="font-bold">JobMarket</div>
          <div className="text-xs text-gray-500">Contract jobs auction</div>
        </div>
      </div>
      <div className="flex gap-3">
        <button onClick={onNew} className="px-4 py-2 bg-white border rounded shadow-sm">Publish Job</button>
      </div>
    </div>
  );
}

function HomePage({ mostRecent10, topActive10, onOpenJob, filterRole, setFilterRole, searchTerm, setSearchTerm }) {
  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
      <div className="lg:col-span-2">
        <section className="bg-white p-5 rounded shadow mb-4">
          <div className="flex items-center justify-between">
            <h3 className="font-semibold">10 Most Recent Jobs</h3>
            <div className="flex items-center gap-2">
              <input value={searchTerm} onChange={e => setSearchTerm(e.target.value)} placeholder="Search jobs, descriptions..." className="border rounded p-2 text-sm" />
            </div>
          </div>

          <div className="mt-3 flex gap-2 flex-wrap">
            <button onClick={() => setFilterRole("")} className={`text-xs px-3 py-1 border rounded ${filterRole === '' ? 'bg-indigo-50' : ''}`}>All</button>
            {ROLE_TAGS.map(tag => (
              <button key={tag} onClick={() => setFilterRole(tag)} className={`text-xs px-3 py-1 border rounded ${filterRole === tag ? 'bg-indigo-50' : ''}`}>{tag}</button>
            ))}
          </div>

          <ul className="space-y-3 mt-4">
            {mostRecent10.map(job => (
              <li key={job.id} className="p-3 border rounded hover:shadow cursor-pointer" onClick={() => onOpenJob(job.id)}>
                <div className="flex justify-between items-start gap-3">
                  <div>
                    <div className="font-medium">{job.title}</div>
                    <div className="text-xs text-gray-500">Posted by {job.posterName} • {new Date(job.createdAt).toLocaleString()}</div>
                    <div className="text-sm mt-2 text-gray-700">{job.description}</div>
                    <div className="mt-2 text-xs text-gray-500">Tags: {job.tags?.join(', ')}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm">Bids: <strong>{job.bids.length}</strong></div>
                    <div className="text-xs text-gray-500">Status: {job.status}</div>
                    <div className="text-xs text-gray-500">Expires: {new Date(job.expiresAt).toLocaleString()}</div>
                  </div>
                </div>
              </li>
            ))}
            {mostRecent10.length === 0 && <li className="text-xs text-gray-500">No jobs match your filters.</li>}
          </ul>
        </section>

        <section className="bg-white p-5 rounded shadow mt-2">
          <h3 className="font-semibold mb-3">Recent Activity (Sample)</h3>
          <div className="text-sm text-gray-600">Each job receives varying numbers of bids. Expired auctions close automatically and lowest bidder is chosen as the winner.</div>
        </section>
      </div>

      <aside>
        <section className="bg-white p-5 rounded shadow">
          <h3 className="font-semibold mb-3">Top 10 Active Open Jobs</h3>
          <ul className="space-y-2">
            {topActive10.map(job => (
              <li key={job.id} className="p-2 border rounded cursor-pointer" onClick={() => onOpenJob(job.id)}>
                <div className="text-sm font-medium truncate">{job.title}</div>
                <div className="text-xs text-gray-500">Bids: {job.bids.length}</div>
                <div className="text-xs text-gray-500">Tags: {job.tags?.join(', ')}</div>
              </li>
            ))}
            {topActive10.length === 0 && <li className="text-xs text-gray-500">No open jobs right now.</li>}
          </ul>
        </section>

        <section className="bg-white p-5 rounded shadow mt-4">
          <h3 className="font-semibold mb-3">Quick Links</h3>
          <div className="text-sm text-gray-600">- Publish a job to get started<br/>- Browse open jobs and place a bid</div>
        </section>
      </aside>
    </div>
  );
}

function PostJob({ onCreate, onCancel }) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [requirements, setRequirements] = useState("");
  const [posterName, setPosterName] = useState("");
  const [contact, setContact] = useState("");
  const [expiresAt, setExpiresAt] = useState(() => new Date(inMinutes(60*24)).toISOString().slice(0,16)); // default 24h from now
  const [tags, setTags] = useState([]);
  const [error, setError] = useState("");

  function bytesLength(str) {
    return new Blob([str || ""]).size;
  }

  function toggleTag(tag) {
    setTags(prev => prev.includes(tag) ? prev.filter(t=>t!==tag) : [...prev, tag]);
  }

  function handleSubmit(e) {
    e.preventDefault();
    if (bytesLength(description) > MAX_TEXT_BYTES) return setError("Description is longer than 16KB.");
    if (bytesLength(requirements) > MAX_TEXT_BYTES) return setError("Requirements is longer than 16KB.");
    if (!posterName || !contact) return setError("Please provide poster name and contact.");
    const parsed = new Date(expiresAt);
    if (isNaN(parsed)) return setError("Invalid expiry date/time.");
    setError("");
    onCreate({ title, description, requirements, posterName, contact, expiresAt: parsed.toISOString(), tags });
  }

  return (
    <div className="bg-white p-6 rounded shadow">
      <h2 className="text-xl font-semibold mb-3">Publish New Job</h2>
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm">Title</label>
          <input value={title} onChange={(e)=>setTitle(e.target.value)} className="w-full border rounded p-2" placeholder="e.g. Data Analyst - short-term contract" />
        </div>

        <div>
          <label className="block text-sm">Description (max 16KB)</label>
          <textarea value={description} onChange={(e)=>setDescription(e.target.value)} className="w-full border rounded p-2 h-28" />
          <div className="text-xs text-gray-500">Size: {new Blob([description || ""]).size} bytes</div>
        </div>

        <div>
          <label className="block text-sm">Requirements (max 16KB)</label>
          <textarea value={requirements} onChange={(e)=>setRequirements(e.target.value)} className="w-full border rounded p-2 h-24" />
          <div className="text-xs text-gray-500">Size: {new Blob([requirements || ""]).size} bytes</div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <div>
            <label className="block text-sm">Poster Name</label>
            <input value={posterName} onChange={(e)=>setPosterName(e.target.value)} className="w-full border rounded p-2" />
          </div>
          <div>
            <label className="block text-sm">Contact Info</label>
            <input value={contact} onChange={(e)=>setContact(e.target.value)} className="w-full border rounded p-2" />
          </div>
        </div>

        <div>
          <label className="block text-sm">Tags (select relevant)</label>
          <div className="mt-2 flex gap-2 flex-wrap">
            {ROLE_TAGS.map(tag => (
              <button type="button" key={tag} onClick={() => toggleTag(tag)} className={`text-xs px-3 py-1 border rounded ${tags.includes(tag) ? 'bg-indigo-50' : ''}`}>{tag}</button>
            ))}
          </div>
        </div>

        <div>
          <label className="block text-sm">Auction Expiration (local)</label>
          <input type="datetime-local" value={expiresAt} onChange={(e)=>setExpiresAt(e.target.value)} className="w-full border rounded p-2" />
        </div>

        {error && <div className="text-sm text-red-600">{error}</div>}

        <div className="flex gap-3">
          <button type="submit" className="px-4 py-2 bg-indigo-600 text-white rounded">Publish</button>
          <button type="button" onClick={onCancel} className="px-4 py-2 border rounded">Cancel</button>
        </div>
      </form>
    </div>
  );
}

function JobPage({ job, onPlaceBid, onBack, nowTick, setJobs }) {
  const [bidAmount, setBidAmount] = useState("");
  const [bidderName, setBidderName] = useState("");
  const [bidderId, setBidderId] = useState("");
  const [error, setError] = useState("");

  if (!job) return (
    <div className="bg-white p-6 rounded shadow">
      <div>Job not found or may have been deleted.</div>
      <div className="mt-3"><button onClick={onBack} className="px-3 py-2 border rounded">Back</button></div>
    </div>
  );

  const lowestBid = job.bids.length ? job.bids.reduce((a,b)=> a.amount <= b.amount ? a : b) : null;

  function submitBid(e) {
    e.preventDefault();
    setError("");
    if (job.status !== "open") return setError("Auction closed — cannot place bid.");
    const amount = Number(bidAmount);
    if (!amount || amount <= 0) return setError("Enter a valid bid amount.");
    if (lowestBid && amount >= lowestBid.amount) {
      return setError(`Bid should be lower than current lowest bid of ${lowestBid.amount}`);
    }
    onPlaceBid({ bidderId: bidderId || `local_${Math.floor(Math.random()*10000)}`, bidderName: bidderName || 'You', amount });
    setBidAmount("");
  }

  // allow manual close for testing (assign winner immediately)
  function forceClose() {
    setJobs(prev => prev.map(j => {
      if (j.id !== job.id) return j;
      const lowest = j.bids.length ? j.bids.reduce((a, b) => (a.amount <= b.amount ? a : b)) : null;
      return { ...j, status: "closed", winnerBidId: lowest ? lowest.id : null };
    }));
  }

  return (
    <div className="bg-white p-6 rounded shadow">
      <div className="flex justify-between items-start">
        <div>
          <h2 className="text-xl font-semibold">{job.title}</h2>
          <div className="text-xs text-gray-500">Posted by {job.posterName} • Contact: {job.contact}</div>
          <div className="text-xs text-gray-500">Tags: {job.tags?.join(', ')}</div>
        </div>
        <div className="text-right">
          <div className="text-sm">Status: <strong>{job.status}</strong></div>
          <div className="text-xs">Expires: {new Date(job.expiresAt).toLocaleString()}</div>
          <div className="text-xs text-gray-600">Time left: {formatTimeRemaining(Math.max(0, job.expiresAt - now()))}</div>
        </div>
      </div>

      <div className="mt-4 grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="md:col-span-2">
          <h3 className="font-medium">Description</h3>
          <p className="mt-2 text-sm text-gray-700 whitespace-pre-line">{job.description}</p>

          <h3 className="font-medium mt-4">Requirements</h3>
          <p className="mt-2 text-sm text-gray-700 whitespace-pre-line">{job.requirements}</p>

          <div className="mt-6">
            <h4 className="font-medium">Bids ({job.bids.length})</h4>
            <div className="mt-2 space-y-2 max-h-48 overflow-auto">
              {job.bids.length === 0 && <div className="text-xs text-gray-500">No bids yet.</div>}
              {job.bids.slice().sort((a,b)=>a.amount-b.amount).map(b => (
                <div key={b.id} className={`p-2 border rounded ${job.winnerBidId === b.id ? 'bg-green-50' : ''}`}>
                  <div className="text-sm font-medium">{b.bidderName} • ₹{b.amount}</div>
                  <div className="text-xs text-gray-500">{new Date(b.createdAt).toLocaleString()}</div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <aside className="p-4 border rounded">
          <div className="text-sm text-gray-600">Current lowest bid</div>
          <div className="text-2xl font-bold mt-1">{lowestBid ? `₹${lowestBid.amount}` : "—"}</div>

          <div className="mt-4 text-sm text-gray-600">Number of bids</div>
          <div className="text-lg font-semibold">{job.bids.length}</div>

          <div className="mt-4">
            <form onSubmit={submitBid} className="space-y-2">
              <div>
                <label className="block text-xs">Your name</label>
                <input value={bidderName} onChange={(e)=>setBidderName(e.target.value)} className="w-full border rounded p-1" />
              </div>
              <div>
                <label className="block text-xs">Bid amount (₹)</label>
                <input value={bidAmount} onChange={(e)=>setBidAmount(e.target.value)} className="w-full border rounded p-1" />
              </div>
              {error && <div className="text-xs text-red-600">{error}</div>}
              <div className="flex gap-2 mt-2">
                <button className="px-3 py-1 bg-indigo-600 text-white rounded" disabled={job.status !== 'open'}>Place Bid</button>
                <button type="button" onClick={onBack} className="px-3 py-1 border rounded">Back</button>
              </div>
            </form>

            <div className="mt-4 text-xs text-gray-500">Auction will close automatically when the expiration time is reached.</div>

            <div className="mt-4">
              <button onClick={forceClose} className="text-xs px-2 py-1 border rounded">Force close (for testing)</button>
            </div>

            {job.status === 'closed' && (
              <div className="mt-4 p-2 bg-green-50 rounded text-sm">
                Winner: {job.winnerBidId ? (job.bids.find(b=>b.id===job.winnerBidId)?.bidderName || 'Unknown') + ` • ₹${job.bids.find(b=>b.id===job.winnerBidId)?.amount}` : 'No bids received.'}
              </div>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}


// End of file
