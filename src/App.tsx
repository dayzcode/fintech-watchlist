import React, { useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Download, Upload, Plus, Trash2, Edit3, BarChart3, Search } from "lucide-react";
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from "recharts";
import { motion } from "framer-motion";
import { Toaster, toast } from "sonner";

// ---------- Minimal Tailwind UI (no external UI lib) ----------
const Button: React.FC<
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "default"|"outline"|"secondary"|"destructive"; size?: "default"|"icon" }
> = ({ className = "", variant = "default", size = "default", ...props }) => {
  const variants = {
    default: "bg-indigo-600 text-white hover:bg-indigo-500 border border-transparent",
    outline: "bg-transparent border border-neutral-700 hover:bg-neutral-800 text-neutral-100",
    secondary: "bg-neutral-800 text-neutral-100 hover:bg-neutral-700 border border-neutral-700",
    destructive: "bg-red-600 text-white hover:bg-red-500 border border-transparent"
  } as const;
  const sizes = {
    default: "h-9 px-3 rounded-xl",
    icon: "h-9 w-9 rounded-xl inline-flex items-center justify-center"
  } as const;
  return (
    <button
      className={`${variants[variant]} ${sizes[size]} text-sm transition-colors ${className}`}
      {...props}
    />
  );
};

const Input: React.FC<React.InputHTMLAttributes<HTMLInputElement>> = ({ className = "", ...props }) => (
  <input
    className={`h-9 w-full rounded-xl border border-neutral-700 bg-neutral-900 px-3 text-sm text-neutral-100 outline-none focus:ring-2 focus:ring-indigo-500 ${className}`}
    {...props}
  />
);

const Label: React.FC<React.LabelHTMLAttributes<HTMLLabelElement>> = ({ className = "", ...props }) => (
  <label className={`text-sm text-neutral-400 ${className}`} {...props} />
);

const Card: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className = "", ...props }) => (
  <div className={`rounded-2xl border border-neutral-800 bg-neutral-900 text-neutral-100 shadow-sm ${className}`} {...props} />
);
const CardContent: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className = "", ...props }) => (
  <div className={`p-4 ${className}`} {...props} />
);

const Badge: React.FC<React.HTMLAttributes<HTMLSpanElement>> = ({ className = "", ...props }) => (
  <span className={`inline-flex items-center rounded-full border border-neutral-700 bg-neutral-800 px-2 py-0.5 text-xs ${className}`} {...props} />
);

// Simple Select
type Option = { value: string; label: string };
const Select: React.FC<{ value: string; onChange: (v: string) => void; options: Option[]; className?: string; }> = ({
  value, onChange, options, className
}) => (
  <select
    value={value}
    onChange={(e: React.ChangeEvent<HTMLSelectElement>) => onChange(e.target.value)}
    className={`h-9 w-full rounded-xl border border-neutral-700 bg-neutral-900 px-3 text-sm text-neutral-100 outline-none focus:ring-2 focus:ring-indigo-500 ${className || ""}`}
  >
    {options.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
  </select>
);

// Typed Tabs
type TabValue = "table" | "allocation";
const Tabs: React.FC<{ value: TabValue; onValueChange: (v: TabValue) => void; children: React.ReactNode }> = ({
  value, onValueChange, children
}) => <div data-tabs data-value={value}>{children}</div>;

const TabsList: React.FC<React.HTMLAttributes<HTMLDivElement>> = ({ className = "", ...props }) => (
  <div className={`inline-flex gap-1 rounded-xl border border-neutral-800 p-1 ${className}`} {...props} />
);

const TabsTrigger: React.FC<{ value: TabValue; current: TabValue; onSelect: (v: TabValue) => void; children: React.ReactNode }> = ({
  value, current, onSelect, children
}) => (
  <button
    className={`px-3 h-8 rounded-lg text-sm ${current === value ? "bg-neutral-100 text-neutral-900" : "text-neutral-200 hover:bg-neutral-800"}`}
    onClick={() => onSelect(value)}
  >
    {children}
  </button>
);

const TabsContent: React.FC<{ value: TabValue; current: TabValue; children: React.ReactNode }> = ({
  value, current, children
}) => (current === value ? <div className="mt-4">{children}</div> : null);

// ---------- Types / State ----------
type Asset = {
  id: string;
  symbol: string;
  name: string;
  sector: string;
  price: number;
  holdings: number;
  costBasis: number;
};

type State = {
  assets: Asset[];
  query: string;
  sectorFilter: string;
  sortBy: "value" | "pl" | "symbol";
};

type Action =
  | { type: "INIT"; payload: Asset[] }
  | { type: "ADD"; payload: Asset }
  | { type: "UPDATE"; payload: Asset }
  | { type: "DELETE"; id: string }
  | { type: "QUERY"; payload: string }
  | { type: "FILTER_SECTOR"; payload: string }
  | { type: "SORT"; payload: State["sortBy"] };

const LS_KEY = "fintech_watchlist_v1";
const uid = () => Math.random().toString(36).slice(2, 9);

const demoAssets: Asset[] = [
  { id: uid(), symbol: "AAPL", name: "Apple Inc.", sector: "Tech", price: 230.11, holdings: 10, costBasis: 190.0 },
  { id: uid(), symbol: "MSFT", name: "Microsoft", sector: "Tech", price: 456.78, holdings: 5, costBasis: 320.0 },
  { id: uid(), symbol: "BTC", name: "Bitcoin", sector: "Crypto", price: 64123, holdings: 0.12, costBasis: 42000 },
  { id: uid(), symbol: "ETH", name: "Ethereum", sector: "Crypto", price: 3240, holdings: 1.8, costBasis: 1900 },
  { id: uid(), symbol: "BP", name: "BP PLC", sector: "Energy", price: 5.76, holdings: 210, costBasis: 4.9 },
];

function persist(assets: Asset[]) {
  localStorage.setItem(LS_KEY, JSON.stringify(assets));
}
function loadAssets(): Asset[] {
  try {
    const raw = localStorage.getItem(LS_KEY);
    return raw ? (JSON.parse(raw) as Asset[]) : demoAssets;
  } catch {
    return demoAssets;
  }
}

function reducer(state: State, action: Action): State {
  switch (action.type) {
    case "INIT": return { ...state, assets: action.payload };
    case "ADD": {
      const assets = [...state.assets, action.payload]; persist(assets); return { ...state, assets };
    }
    case "UPDATE": {
      const assets = state.assets.map((a) => (a.id === action.payload.id ? action.payload : a));
      persist(assets); return { ...state, assets };
    }
    case "DELETE": {
      const assets = state.assets.filter((a) => a.id !== action.id);
      persist(assets); return { ...state, assets };
    }
    case "QUERY": return { ...state, query: action.payload };
    case "FILTER_SECTOR": return { ...state, sectorFilter: action.payload };
    case "SORT": return { ...state, sortBy: action.payload };
    default: return state;
  }
}

// ---------- Form ----------
function AssetForm({ initial, onSave }: { initial?: Partial<Asset>; onSave: (a: Asset) => void }) {
  const [symbol, setSymbol] = useState(initial?.symbol ?? "");
  const [name, setName] = useState(initial?.name ?? "");
  const [sector, setSector] = useState(initial?.sector ?? "Tech");
  const [price, setPrice] = useState<number>(Number(initial?.price ?? 0));
  const [holdings, setHoldings] = useState<number>(Number(initial?.holdings ?? 0));
  const [costBasis, setCostBasis] = useState<number>(Number(initial?.costBasis ?? 0));

  const canSave = symbol && name && sector && price > 0 && holdings >= 0 && costBasis >= 0;

  return (
    <div className="grid gap-4 py-2">
      <div className="grid grid-cols-4 items-center gap-2">
        <Label className="text-right">Symbol</Label>
        <Input className="col-span-3" value={symbol}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSymbol(e.target.value.toUpperCase())}
          placeholder="AAPL / BTC" />
      </div>
      <div className="grid grid-cols-4 items-center gap-2">
        <Label className="text-right">Name</Label>
        <Input className="col-span-3" value={name}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setName(e.target.value)}
          placeholder="Apple Inc." />
      </div>
      <div className="grid grid-cols-4 items-center gap-2">
        <Label className="text-right">Sector</Label>
        <div className="col-span-3">
          <Select
            value={sector}
            onChange={(v: string) => setSector(v)}
            options={['Tech','Crypto','Energy','Finance','Consumer','Industrial','Other'].map(s => ({ value: s, label: s }))}
          />
        </div>
      </div>
      <div className="grid grid-cols-4 items-center gap-2">
        <Label className="text-right">Price</Label>
        <Input type="number" className="col-span-3" value={price}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPrice(Number(e.target.value))} />
      </div>
      <div className="grid grid-cols-4 items-center gap-2">
        <Label className="text-right">Holdings</Label>
        <Input type="number" className="col-span-3" value={holdings}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setHoldings(Number(e.target.value))} />
      </div>
      <div className="grid grid-cols-4 items-center gap-2">
        <Label className="text-right">Cost Basis</Label>
        <Input type="number" className="col-span-3" value={costBasis}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setCostBasis(Number(e.target.value))} />
      </div>
      <Button
        disabled={!canSave}
        onClick={() =>
          onSave({ id: initial?.id ?? uid(), symbol, name, sector, price, holdings, costBasis } as Asset)
        }
      >
        Save Asset
      </Button>
    </div>
  );
}

// ---------- App ----------
export default function App() {
  const [state, dispatch] = useReducer(reducer, { assets: [], query: "", sectorFilter: "All", sortBy: "value" });
  const [tab, setTab] = useState<TabValue>("table");
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Asset | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => { dispatch({ type: "INIT", payload: loadAssets() }); }, []);

  const filtered = useMemo(() => {
    const q = state.query.trim().toLowerCase();
    const arr = state.assets.filter((x) =>
      (state.sectorFilter === "All" || x.sector === state.sectorFilter) &&
      (!q || x.symbol.toLowerCase().includes(q) || x.name.toLowerCase().includes(q))
    );
    const byValue = (x: Asset) => x.holdings * x.price;
    const byPL = (x: Asset) => (x.price - x.costBasis) * x.holdings;
    const bySymbol = (x: Asset) => x.symbol;
    const sorter = state.sortBy === "value" ? byValue : state.sortBy === "pl" ? byPL : bySymbol;
    return [...arr].sort((a, b) => {
      const av = sorter(a), bv = sorter(b);
      if (typeof av === "number" && typeof bv === "number") return bv - av;
      return String(av).localeCompare(String(bv));
    });
  }, [state.assets, state.query, state.sectorFilter, state.sortBy]);

  const totals = useMemo(() => {
    const value = state.assets.reduce((acc, x) => acc + x.holdings * x.price, 0);
    const cost = state.assets.reduce((acc, x) => acc + x.holdings * x.costBasis, 0);
    const pl = value - cost;
    const plPct = cost > 0 ? (pl / cost) * 100 : 0;
    return { value, cost, pl, plPct };
  }, [state.assets]);

  const sectorData = useMemo(() => {
    const map = new Map<string, number>();
    state.assets.forEach((a) => {
      const v = a.holdings * a.price;
      map.set(a.sector, (map.get(a.sector) || 0) + v);
    });
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [state.assets]);

  function exportJSON() {
    const blob = new Blob([JSON.stringify(state.assets, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = "watchlist.json"; a.click();
    URL.revokeObjectURL(url);
  }

  function importJSON(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result)) as Asset[];
        if (!Array.isArray(data)) throw new Error("Invalid file");
        persist(data);
        dispatch({ type: "INIT", payload: data });
        toast.success("Imported watchlist ✅");
      } catch (e: unknown) {
        toast.error("Import failed");
        console.error(e);
      }
    };
    reader.readAsText(file);
  }

  function simulatePrices() {
    const next = state.assets.map((a) => {
      const drift = (Math.random() - 0.5) * 0.02; // +-1%
      const price = Math.max(0.0001, a.price * (1 + drift));
      return { ...a, price: Number(price.toFixed(2)) };
    });
    persist(next);
    dispatch({ type: "INIT", payload: next });
  }

  return (
    <div className="min-h-screen bg-neutral-950 text-neutral-100 p-6">
      <Toaster richColors position="top-right" />
      <div className="mx-auto max-w-6xl space-y-6">
        <motion.div initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-3xl font-bold">Fintech Watchlist</h1>
            <p className="text-neutral-400">React + TypeScript • LocalStorage • Charts • CRUD • Import/Export</p>
          </div>
          <div className="flex gap-2">
            <Button onClick={simulatePrices} variant="secondary" title="Randomize prices for demo">
              <BarChart3 className="mr-2 h-4 w-4" /> Simulate
            </Button>
            <Button onClick={exportJSON} variant="outline">
              <Download className="mr-2 h-4 w-4" /> Export
            </Button>
            <Button variant="outline" onClick={() => fileInputRef.current?.click()}>
              <Upload className="mr-2 h-4 w-4" /> Import
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              className="hidden"
              onChange={(e: React.ChangeEvent<HTMLInputElement>) => {
                const f = e.target.files?.[0];
                if (f) importJSON(f);
              }}
            />
            <Button onClick={() => { setEditing(null); setModalOpen(true); }}>
              <Plus className="mr-2 h-4 w-4" /> Add Asset
            </Button>
          </div>
        </motion.div>

        <Tabs value={tab} onValueChange={setTab}>
          <TabsList>
            <TabsTrigger value="table" current={tab} onSelect={setTab}>Holdings</TabsTrigger>
            <TabsTrigger value="allocation" current={tab} onSelect={setTab}>Allocation</TabsTrigger>
          </TabsList>

          <TabsContent value="table" current={tab}>
            <Card>
              <CardContent className="p-4 grid grid-cols-1 md:grid-cols-4 gap-4">
                <div className="flex items-center gap-2 md:col-span-2">
                  <Search className="h-4 w-4" />
                  <Input placeholder="Search symbol or name"
                    value={state.query}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      dispatch({ type: "QUERY", payload: e.target.value })
                    }
                  />
                </div>
                <div>
                  <Label className="mb-1 block">Sector</Label>
                  <Select
                    value={state.sectorFilter}
                    onChange={(v) => dispatch({ type: "FILTER_SECTOR", payload: v })}
                    options={["All","Tech","Crypto","Energy","Finance","Consumer","Industrial","Other"].map(s => ({ value: s, label: s }))}
                  />
                </div>
                <div>
                  <Label className="mb-1 block">Sort by</Label>
                  <Select
                    value={state.sortBy}
                    onChange={(v) => dispatch({ type: "SORT", payload: v as State["sortBy"] })}
                    options={[
                      { value: "value", label: "Portfolio Value" },
                      { value: "pl", label: "P/L" },
                      { value: "symbol", label: "Symbol" }
                    ]}
                  />
                </div>
              </CardContent>
            </Card>

            <div className="grid md:grid-cols-3 gap-4 mt-4">
              <Card><CardContent><div className="text-sm text-neutral-400">Portfolio Value</div>
                <div className="text-2xl font-semibold">£{totals.value.toLocaleString(undefined, { maximumFractionDigits: 2 })}</div></CardContent></Card>
              <Card><CardContent><div className="text-sm text-neutral-400">Unrealized P/L</div>
                <div className={`text-2xl font-semibold ${totals.pl >= 0 ? "text-green-500" : "text-red-500"}`}>
                  £{totals.pl.toLocaleString(undefined, { maximumFractionDigits: 2 })} ({totals.plPct.toFixed(2)}%)
                </div></CardContent></Card>
              <Card><CardContent><div className="text-sm text-neutral-400">Assets</div>
                <div className="text-2xl font-semibold">{state.assets.length}</div></CardContent></Card>
            </div>

            <Card className="mt-4">
              <CardContent className="p-0 overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-neutral-900">
                    <tr className="text-left">
                      <th className="px-4 py-3">Symbol</th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Sector</th>
                      <th className="px-4 py-3 text-right">Price</th>
                      <th className="px-4 py-3 text-right">Holdings</th>
                      <th className="px-4 py-3 text-right">Value</th>
                      <th className="px-4 py-3 text-right">P/L</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((a) => {
                      const value = a.holdings * a.price;
                      const pl = (a.price - a.costBasis) * a.holdings;
                      const isUp = pl >= 0;
                      return (
                        <tr key={a.id} className="border-b border-neutral-800 last:border-none">
                          <td className="px-4 py-3 font-semibold"><Badge>{a.symbol}</Badge></td>
                          <td className="px-4 py-3">{a.name}</td>
                          <td className="px-4 py-3">{a.sector}</td>
                          <td className="px-4 py-3 text-right">{a.price.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                          <td className="px-4 py-3 text-right">{a.holdings.toLocaleString()}</td>
                          <td className="px-4 py-3 text-right font-medium">£{value.toLocaleString(undefined, { maximumFractionDigits: 2 })}</td>
                          <td className={`px-4 py-3 text-right font-medium ${isUp ? "text-green-500" : "text-red-500"}`}>
                            £{pl.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-2">
                              <Button size="icon" variant="outline" title="Edit" onClick={() => { setEditing(a); setModalOpen(true); }}>
                                <Edit3 className="h-4 w-4" />
                              </Button>
                              <Button size="icon" variant="destructive" title="Delete" onClick={() => dispatch({ type: "DELETE", id: a.id })}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filtered.length === 0 && (
                      <tr><td colSpan={8} className="px-4 py-8 text-center text-neutral-400">No assets found. Try adjusting filters.</td></tr>
                    )}
                  </tbody>
                </table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="allocation" current={tab}>
            <Card>
              <CardContent className="p-6 h-[420px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={sectorData} dataKey="value" nameKey="name" outerRadius={140} label>
                      {sectorData.map((_, i) => (<Cell key={i} />))}
                    </Pie>
                    <Tooltip formatter={(v: number) => `£${Number(v).toLocaleString(undefined, { maximumFractionDigits: 2 })}`} />
                  </PieChart>
                </ResponsiveContainer>
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>

        <footer className="text-xs text-neutral-400 text-center py-4">
          Built with React + TypeScript, Tailwind, lucide-react, recharts, framer-motion. Data persists locally.
        </footer>
      </div>

      {/* Minimal modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <div className="absolute inset-0 bg-black/50" onClick={() => { setEditing(null); setModalOpen(false); }} />
          <div className="relative z-10 w-[min(640px,92vw)] rounded-2xl border border-neutral-800 bg-neutral-900 p-4 shadow-xl">
            <div className="mb-2">
              <h2 className="text-lg font-semibold">{editing ? `Edit ${editing.symbol}` : "Add Asset"}</h2>
              <p className="text-sm text-neutral-400">Track stocks, crypto, ETFs, or anything with a price.</p>
            </div>
            <AssetForm
              initial={editing ?? { sector: "Tech" }}
              onSave={(a) => {
                if (editing) {
                  dispatch({ type: "UPDATE", payload: a });
                  toast.success(`Updated ${a.symbol}`);
                } else {
                  dispatch({ type: "ADD", payload: a });
                  toast.success(`Added ${a.symbol}`);
                }
                setEditing(null);
                setModalOpen(false);
              }}
            />
            <div className="mt-4 flex justify-end">
              <Button variant="outline" onClick={() => { setEditing(null); setModalOpen(false); }}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
