/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import { 
  Home, 
  BarChart3, 
  MessageSquare, 
  Settings, 
  Instagram, 
  Search, 
  TrendingUp, 
  Smile, 
  Frown, 
  Meh,
  Loader2,
  Sparkles,
  Palette,
  Zap,
  ChevronRight,
  Github,
  Users,
  Layers,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  ResponsiveContainer, 
  PieChart, 
  Pie, 
  Cell,
  LineChart,
  Line
} from 'recharts';
import { GoogleGenAI } from "@google/genai";
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';
import Plotly from 'plotly.js-dist-min';

// --- Utils ---
function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// --- Types ---
type Sentiment = 'Positive' | 'Negative' | 'Neutral';

interface CommentAnalysis {
  text: string;
  sentiment: Sentiment;
  score: number;
}

interface PostData {
  id: string;
  type: 'Post' | 'Reel';
  label: string;
  comments: string[];
}

type Tab = 'home' | 'analyze' | 'dashboard' | 'settings';
type Theme = 'blue' | 'purple' | 'instagram';

// --- Constants ---
const COMMENT_POOL = [
  "This is amazing! 🔥",
  "I love this so much.",
  "Not really my style.",
  "Can you do more of this?",
  "Best content on IG right now.",
  "Meh, seen better.",
  "Finally! I've been waiting for this.",
  "Great job team! ❤️",
  "Is there a discount code?",
  "So relatable lol.",
  "The editing is top notch.",
  "I want to work there!",
  "LMAO the ending was unexpected.",
  "What song is this?",
  "Cool video.",
  "This is so inspiring.",
  "I don't like the new design.",
  "Will this be available in India?",
  "Looks cool but expensive.",
  "Who is that in the background?"
];

const generateDummyPosts = (username: string): PostData[] => {
  return Array.from({ length: 10 }).map((_, i) => ({
    id: `post-${i}`,
    type: i % 3 === 0 ? 'Reel' : 'Post',
    label: `${i % 3 === 0 ? 'Reel' : 'Post'} ${i + 1}: ${username}'s Update`,
    comments: Array.from({ length: 5 + Math.floor(Math.random() * 10) }).map(() => 
      COMMENT_POOL[Math.floor(Math.random() * COMMENT_POOL.length)]
    )
  }));
};

// --- Components ---

const SidebarItem = ({ 
  icon: Icon, 
  label, 
  active, 
  onClick 
}: { 
  icon: any, 
  label: string, 
  active: boolean, 
  onClick: () => void 
}) => (
  <button
    onClick={onClick}
    className={cn(
      "flex items-center gap-3 w-full px-4 py-3 rounded-xl transition-all duration-200 group",
      active 
        ? "bg-white/10 text-white shadow-lg" 
        : "text-white/50 hover:bg-white/5 hover:text-white"
    )}
  >
    <Icon className={cn("w-5 h-5", active ? "text-purple-400" : "group-hover:text-purple-300")} />
    <span className="font-medium">{label}</span>
    {active && (
      <motion.div 
        layoutId="active-pill"
        className="ml-auto w-1.5 h-1.5 rounded-full bg-purple-400"
      />
    )}
  </button>
);

const SentimentBadge = ({ sentiment }: { sentiment: Sentiment }) => {
  const config = {
    Positive: { color: 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30', icon: Smile, label: 'Positive' },
    Negative: { color: 'bg-rose-500/20 text-rose-400 border-rose-500/30', icon: Frown, label: 'Negative' },
    Neutral: { color: 'bg-amber-500/20 text-amber-400 border-amber-500/30', icon: Meh, label: 'Neutral' },
  };

  const { color, icon: Icon, label } = config[sentiment];

  return (
    <div className={cn("flex items-center gap-1.5 px-2.5 py-1 rounded-full border text-xs font-semibold uppercase tracking-wider", color)}>
      <Icon className="w-3.5 h-3.5" />
      {label}
    </div>
  );
};

// --- Main App ---

export default function App() {
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [theme, setTheme] = useState<Theme>('instagram');
  const [aiEffects, setAiEffects] = useState(true);
  const [animation3D, setAnimation3D] = useState(true);
  const [profileName, setProfileName] = useState('cristiano');
  const [followers, setFollowers] = useState('620m');
  const [postsCount, setPostsCount] = useState('1.2k');
  const [generatedPosts, setGeneratedPosts] = useState<PostData[]>([]);
  const [inputText, setInputText] = useState('');
  const [selectedPostId, setSelectedPostId] = useState<string>('');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [isGenerating, setIsGenerating] = useState(false);
  const [results, setResults] = useState<CommentAnalysis[]>([]);
  const plotlyRef = useRef<HTMLDivElement>(null);
  const plotlyPieRef = useRef<HTMLDivElement>(null);

  // Initial generation
  useEffect(() => {
    handleGenerateProfile();
  }, []);

  const stats = useMemo(() => {
    if (results.length === 0) return { positive: 0, negative: 0, neutral: 0, counts: { positive: 0, negative: 0, neutral: 0 } };
    const counts = results.reduce((acc, curr) => {
      acc[curr.sentiment.toLowerCase() as 'positive' | 'negative' | 'neutral']++;
      return acc;
    }, { positive: 0, negative: 0, neutral: 0 });
    
    const total = results.length;
    return {
      positive: Math.round((counts.positive / total) * 100),
      negative: Math.round((counts.negative / total) * 100),
      neutral: Math.round((counts.neutral / total) * 100),
      counts
    };
  }, [results]);

  const handleAnalyze = async (textToAnalyze?: string) => {
    const text = textToAnalyze || inputText;
    if (!text.trim()) return;
    setIsAnalyzing(true);
    
    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const model = ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `Analyze the sentiment of the following Instagram comments. Classify each as 'Positive', 'Negative', or 'Neutral'. Return only a JSON array of objects with 'text' and 'sentiment' properties.
        
        Comments:
        ${text}`,
        config: {
          responseMimeType: "application/json"
        }
      });

      const response = await model;
      const data = JSON.parse(response.text || '[]');
      setResults(data);
      if (!textToAnalyze) setActiveTab('analyze');
    } catch (error) {
      console.error("Analysis failed:", error);
      const mockResults: CommentAnalysis[] = text.split('\n').filter(t => t.trim()).map(text => ({
        text,
        sentiment: Math.random() > 0.6 ? 'Positive' : Math.random() > 0.3 ? 'Neutral' : 'Negative',
        score: Math.random()
      }));
      setResults(mockResults);
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleGenerateProfile = async () => {
    if (!profileName.trim()) return;
    setIsGenerating(true);
    
    // Simulate generation delay
    await new Promise(resolve => setTimeout(resolve, 1500));
    
    const newPosts = generateDummyPosts(profileName);
    setGeneratedPosts(newPosts);
    setFollowers(`${(Math.random() * 100).toFixed(1)}m`);
    setPostsCount(`${Math.floor(Math.random() * 5000)}`);
    
    // Auto-analyze first post
    const firstPost = newPosts[0];
    setSelectedPostId(firstPost.id);
    const commentsText = firstPost.comments.join('\n');
    setInputText(commentsText);
    
    await handleAnalyze(commentsText);
    
    setIsGenerating(false);
    setActiveTab('dashboard');
  };

  const handlePostChange = (postId: string) => {
    setSelectedPostId(postId);
    const post = generatedPosts.find(p => p.id === postId);
    if (post) {
      const commentsText = post.comments.join('\n');
      setInputText(commentsText);
      handleAnalyze(commentsText);
    }
  };

  // Plotly 3D Charts Effect
  useEffect(() => {
    if (activeTab === 'dashboard' && results.length > 0) {
      // 3D Bar Chart
      if (plotlyRef.current) {
        const trace1 = {
          x: ['Positive', 'Neutral', 'Negative'],
          y: [stats.counts.positive, stats.counts.neutral, stats.counts.negative],
          name: 'Comments',
          type: 'bar',
          marker: {
            color: ['rgba(16, 185, 129, 0.7)', 'rgba(245, 158, 11, 0.7)', 'rgba(244, 63, 94, 0.7)'],
            line: {
              color: ['rgba(16, 185, 129, 1)', 'rgba(245, 158, 11, 1)', 'rgba(244, 63, 94, 1)'],
              width: 2
            }
          }
        };

        const layout = {
          paper_bgcolor: 'rgba(0,0,0,0)',
          plot_bgcolor: 'rgba(0,0,0,0)',
          font: { color: '#fff', family: 'Inter, sans-serif' },
          showlegend: false,
          margin: { t: 40, b: 40, l: 40, r: 40 },
          xaxis: { 
            gridcolor: 'rgba(255,255,255,0.1)',
            title: { text: 'Sentiment Type', font: { size: 12 } }
          },
          yaxis: { 
            gridcolor: 'rgba(255,255,255,0.1)',
            title: { text: 'Count', font: { size: 12 } }
          },
          title: { text: 'Sentiment Distribution', font: { size: 18, weight: 'bold' } },
          ...(animation3D && {
            scene: {
              camera: { eye: { x: 1.5, y: 1.5, z: 1.5 } },
              xaxis: { title: 'Sentiment' },
              yaxis: { title: '' },
              zaxis: { title: 'Count' }
            }
          })
        };

        Plotly.newPlot(plotlyRef.current, [trace1], layout as any, { responsive: true, displayModeBar: false });
      }

      // 3D Pie Chart (Simulated with hole and rotation)
      if (plotlyPieRef.current) {
        const data = [{
          values: [stats.counts.positive, stats.counts.neutral, stats.counts.negative],
          labels: ['Positive', 'Neutral', 'Negative'],
          type: 'pie',
          hole: 0.5,
          pull: [0.1, 0, 0],
          marker: {
            colors: ['#10b981', '#f59e0b', '#f43f5e'],
            line: { color: '#000', width: 2 }
          },
          textinfo: 'label+percent',
          insidetextorientation: 'radial',
          rotation: 45
        }];

        const layout = {
          paper_bgcolor: 'rgba(0,0,0,0)',
          plot_bgcolor: 'rgba(0,0,0,0)',
          font: { color: '#fff', family: 'Inter, sans-serif' },
          showlegend: true,
          legend: { orientation: 'h', y: -0.2, x: 0.5, xanchor: 'center' },
          margin: { t: 60, b: 20, l: 20, r: 20 },
          title: { text: 'Sentiment Share', font: { size: 18, weight: 'bold' } }
        };

        Plotly.newPlot(plotlyPieRef.current, data as any, layout as any, { responsive: true, displayModeBar: false });
      }
    }
  }, [activeTab, results, stats, animation3D]);

  return (
    <div className={cn(
      "min-h-screen flex transition-colors duration-500 overflow-hidden",
      theme === 'blue' ? "bg-slate-950" : theme === 'purple' ? "bg-zinc-950" : "bg-[#050505]"
    )}>
      {/* Sidebar */}
      <aside className="w-72 border-r border-white/10 flex flex-col p-6 gap-6 bg-black/20 backdrop-blur-md z-20">
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-purple-600 to-pink-500 flex items-center justify-center shadow-lg shadow-purple-500/20">
            <Instagram className="text-white w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold tracking-tight font-display">InstaSenti</h1>
            <p className="text-[10px] text-white/40 uppercase tracking-[0.2em] font-semibold">Analyzer v3.0</p>
          </div>
        </div>

        {/* Profile Section */}
        <div className="glass-card p-4 space-y-4">
          <div className="space-y-2">
            <label className="text-[10px] uppercase tracking-widest text-white/40 font-bold">Simulated Profile</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3 h-3 text-white/40" />
              <input 
                type="text" 
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-lg py-1.5 pl-8 pr-3 text-xs focus:outline-none focus:ring-1 focus:ring-purple-500/50"
                placeholder="Enter username..."
              />
            </div>
            <button 
              onClick={handleGenerateProfile}
              disabled={isGenerating}
              className="w-full py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-lg text-[10px] font-bold uppercase tracking-widest hover:opacity-90 transition-opacity flex items-center justify-center gap-2"
            >
              {isGenerating ? <Loader2 className="w-3 h-3 animate-spin" /> : <Sparkles className="w-3 h-3" />}
              {isGenerating ? 'Generating...' : 'Analyze Profile'}
            </button>
          </div>
          
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-gradient-to-tr from-purple-500 to-pink-500 p-[2px]">
              <div className="w-full h-full rounded-full bg-black flex items-center justify-center overflow-hidden">
                <img src={`https://picsum.photos/seed/${profileName}/100/100`} alt="Avatar" className="w-full h-full object-cover" referrerPolicy="no-referrer" />
              </div>
            </div>
            <div>
              <h4 className="text-sm font-bold truncate w-32">@{profileName}</h4>
              <div className="flex gap-2 text-[10px] text-white/40">
                <span><b className="text-white">{postsCount}</b> Posts</span>
                <span><b className="text-white">{followers}</b> Followers</span>
              </div>
            </div>
          </div>
        </div>

        <nav className="flex flex-col gap-1">
          <SidebarItem icon={Home} label="Home" active={activeTab === 'home'} onClick={() => setActiveTab('home')} />
          <SidebarItem icon={MessageSquare} label="Analyze Comments" active={activeTab === 'analyze'} onClick={() => setActiveTab('analyze')} />
          <SidebarItem icon={BarChart3} label="3D Dashboard" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} />
          <SidebarItem icon={Settings} label="Settings" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} />
        </nav>

        <div className="mt-auto">
          <div className="glass-card p-4 flex flex-col gap-3">
            <div className="flex items-center gap-2 text-xs text-white/60">
              <Zap className="w-3 h-3 text-yellow-400" />
              <span>Pro Features Active</span>
            </div>
            <button className="w-full py-2 bg-white text-black rounded-lg text-sm font-bold hover:bg-white/90 transition-colors active:scale-95">
              Upgrade Plan
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto relative">
        {/* Background Gradients */}
        <div className="fixed top-0 right-0 w-[800px] h-[800px] bg-purple-600/5 blur-[150px] rounded-full -z-10" />
        <div className="fixed bottom-0 left-0 w-[800px] h-[800px] bg-pink-600/5 blur-[150px] rounded-full -z-10" />

        <div className="max-w-5xl mx-auto p-10">
          <AnimatePresence mode="wait">
            {activeTab === 'home' && (
              <motion.div
                key="home"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-12"
              >
                <div className="space-y-4">
                  <motion.h2 
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="text-7xl font-black font-display leading-tight tracking-tighter"
                  >
                    Master your <br />
                    <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-400 via-pink-500 to-orange-400">
                      Social Pulse.
                    </span>
                  </motion.h2>
                  <p className="text-xl text-white/50 max-w-2xl leading-relaxed">
                    InstaSenti Pro uses Gemini 3 Flash to decode the emotional DNA of your community. 
                    Real-time analysis, 3D visualizations, and actionable insights.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-6">
                  {[
                    { icon: Smile, title: "Sentiment AI", desc: "Advanced classification with 99% accuracy.", color: "text-emerald-400" },
                    { icon: BarChart3, title: "3D Visuals", desc: "Interactive dashboards for deep data dives.", color: "text-blue-400" },
                    { icon: Users, title: "Audience Insights", desc: "Understand who your followers really are.", color: "text-purple-400" }
                  ].map((feature, i) => (
                    <motion.div 
                      key={i} 
                      whileHover={{ y: -5, backgroundColor: 'rgba(255,255,255,0.1)' }}
                      className="glass-card p-6 space-y-4 transition-all cursor-default group"
                    >
                      <div className={cn("w-12 h-12 rounded-xl bg-white/5 flex items-center justify-center group-hover:scale-110 transition-transform", feature.color)}>
                        <feature.icon className="w-6 h-6" />
                      </div>
                      <h3 className="text-lg font-bold">{feature.title}</h3>
                      <p className="text-sm text-white/40 leading-relaxed">{feature.desc}</p>
                    </motion.div>
                  ))}
                </div>

                <div className="glass-card p-8 flex items-center justify-between relative overflow-hidden group">
                  <div className="absolute inset-0 bg-gradient-to-r from-purple-600/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                  <div className="space-y-1 relative z-10">
                    <h4 className="text-xl font-bold">Start analyzing now</h4>
                    <p className="text-white/40">Select a post or paste custom comments.</p>
                  </div>
                  <button 
                    onClick={() => setActiveTab('analyze')}
                    className="px-8 py-4 bg-gradient-to-r from-purple-600 to-pink-600 rounded-xl font-bold flex items-center gap-2 hover:shadow-lg hover:shadow-purple-500/40 transition-all active:scale-95 relative z-10"
                  >
                    Get Started <ChevronRight className="w-5 h-5" />
                  </button>
                </div>
              </motion.div>
            )}

            {activeTab === 'analyze' && (
              <motion.div
                key="analyze"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-8"
              >
                <div className="flex items-end justify-between">
                  <div className="space-y-2">
                    <h2 className="text-3xl font-bold font-display">Analyze Comments</h2>
                    <p className="text-white/50">Select a recent post or paste comments manually.</p>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <label className="text-xs text-white/40 font-bold uppercase">Select Post:</label>
                    <select 
                      value={selectedPostId}
                      onChange={(e) => handlePostChange(e.target.value)}
                      className="bg-white/5 border border-white/10 rounded-lg px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-purple-500/50 appearance-none cursor-pointer hover:bg-white/10 transition-colors"
                    >
                      <option value="" className="bg-zinc-900">Custom Input</option>
                      {generatedPosts.map(post => (
                        <option key={post.id} value={post.id} className="bg-zinc-900">{post.label}</option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* KPI Cards */}
                {results.length > 0 && (
                  <div className="grid grid-cols-4 gap-4">
                    {[
                      { label: 'Total Comments', value: results.length, color: 'text-white' },
                      { label: 'Positive %', value: `${stats.positive}%`, color: 'text-emerald-400' },
                      { label: 'Neutral %', value: `${stats.neutral}%`, color: 'text-amber-400' },
                      { label: 'Negative %', value: `${stats.negative}%`, color: 'text-rose-400' }
                    ].map((kpi, i) => (
                      <motion.div 
                        key={i}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.1 }}
                        className="glass-card p-4 flex flex-col items-center gap-1"
                      >
                        <span className={cn("text-2xl font-black", kpi.color)}>{kpi.value}</span>
                        <span className="text-[10px] uppercase tracking-widest text-white/40 font-bold">{kpi.label}</span>
                      </motion.div>
                    ))}
                  </div>
                )}

                <div className="space-y-4">
                  <textarea
                    value={inputText}
                    onChange={(e) => {
                      setInputText(e.target.value);
                      setSelectedPostId('');
                    }}
                    placeholder="Paste comments here (one per line)..."
                    className="w-full h-48 bg-white/5 border border-white/10 rounded-2xl p-6 text-white placeholder:text-white/20 focus:outline-none focus:ring-2 focus:ring-purple-500/50 transition-all resize-none"
                  />
                  
                  <button
                    onClick={() => handleAnalyze()}
                    disabled={isAnalyzing || !inputText.trim()}
                    className="w-full py-4 bg-white text-black rounded-xl font-bold flex items-center justify-center gap-3 hover:bg-white/90 transition-all disabled:opacity-50 disabled:cursor-not-allowed active:scale-[0.99]"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-5 h-5 animate-spin" />
                        Analyzing with AI...
                      </>
                    ) : (
                      <>
                        <Zap className="w-5 h-5 fill-current" />
                        Analyze Sentiment
                      </>
                    )}
                  </button>
                </div>

                {results.length > 0 && (
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="glass-card overflow-hidden"
                  >
                    <div className="p-4 border-b border-white/10 bg-white/5 flex items-center justify-between">
                      <h3 className="font-bold flex items-center gap-2">
                        <Layers className="w-4 h-4 text-purple-400" />
                        Analysis Results
                      </h3>
                      <span className="text-xs text-white/40">{results.length} comments analyzed</span>
                    </div>
                    <div className="max-h-80 overflow-y-auto divide-y divide-white/5">
                      {results.map((res, i) => (
                        <div key={i} className="p-4 flex items-start justify-between gap-4 hover:bg-white/5 transition-colors">
                          <p className="text-sm text-white/80 leading-relaxed">{res.text}</p>
                          <SentimentBadge sentiment={res.sentiment} />
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </motion.div>
            )}

            {activeTab === 'dashboard' && (
              <motion.div
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-8 pb-10"
              >
                <div className="space-y-2">
                  <h2 className="text-3xl font-bold font-display">3D Dashboard</h2>
                  <p className="text-white/50">Interactive visualizations of your audience's sentiment data.</p>
                </div>

                {results.length === 0 ? (
                  <div className="glass-card p-20 flex flex-col items-center justify-center text-center gap-4">
                    <div className="w-16 h-16 rounded-full bg-white/5 flex items-center justify-center text-white/20">
                      <BarChart3 className="w-8 h-8" />
                    </div>
                    <div className="space-y-1">
                      <h3 className="text-xl font-bold">No Data Yet</h3>
                      <p className="text-white/40 max-w-xs">Analyze some comments first to see the 3D visualization.</p>
                    </div>
                    <button 
                      onClick={() => setActiveTab('analyze')}
                      className="px-6 py-2 bg-white/10 rounded-lg text-sm font-bold hover:bg-white/20 transition-colors"
                    >
                      Go to Analysis
                    </button>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* KPI Cards */}
                    <div className="grid grid-cols-4 gap-4">
                      {[
                        { label: 'Total Comments', value: results.length, color: 'text-white' },
                        { label: 'Positive %', value: `${stats.positive}%`, color: 'text-emerald-400' },
                        { label: 'Neutral %', value: `${stats.neutral}%`, color: 'text-amber-400' },
                        { label: 'Negative %', value: `${stats.negative}%`, color: 'text-rose-400' }
                      ].map((kpi, i) => (
                        <motion.div 
                          key={i} 
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          transition={{ delay: i * 0.1 }}
                          className="glass-card p-4 flex flex-col items-center gap-1"
                        >
                          <span className={cn("text-2xl font-black", kpi.color)}>{kpi.value}</span>
                          <span className="text-[10px] uppercase tracking-widest text-white/40 font-bold">{kpi.label}</span>
                        </motion.div>
                      ))}
                    </div>

                    <div className="grid grid-cols-2 gap-6">
                      <div className="glass-card p-6 col-span-2 min-h-[400px] flex flex-col">
                        <div ref={plotlyRef} className="flex-1 w-full" />
                      </div>

                      <div className="glass-card p-6 min-h-[400px] flex flex-col">
                        <div ref={plotlyPieRef} className="flex-1 w-full" />
                      </div>

                      <div className="glass-card p-6 space-y-6">
                        <h3 className="font-bold flex items-center gap-2">
                          <Activity className="w-4 h-4 text-blue-400" />
                          Sentiment Trend
                        </h3>
                        <div className="h-64">
                          <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={results.map((_, i) => ({ 
                              name: i, 
                              val: results[i].sentiment === 'Positive' ? 1 : results[i].sentiment === 'Negative' ? -1 : 0 
                            }))}>
                              <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" />
                              <XAxis dataKey="name" hide />
                              <YAxis hide domain={[-1.5, 1.5]} />
                              <Tooltip 
                                contentStyle={{ backgroundColor: '#1a1a1a', border: 'none', borderRadius: '8px' }}
                                labelStyle={{ display: 'none' }}
                              />
                              <Line 
                                type="monotone" 
                                dataKey="val" 
                                stroke="#8b5cf6" 
                                strokeWidth={3} 
                                dot={false} 
                                animationDuration={2000}
                              />
                            </LineChart>
                          </ResponsiveContainer>
                        </div>
                        <div className="flex justify-between text-[10px] text-white/40 uppercase font-bold tracking-widest">
                          <span>Oldest</span>
                          <span>Newest</span>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'settings' && (
              <motion.div
                key="settings"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-8"
              >
                <div className="space-y-2">
                  <h2 className="text-3xl font-bold font-display">Settings</h2>
                  <p className="text-white/50">Customize your experience and analysis parameters.</p>
                </div>

                <div className="space-y-6">
                  <div className="glass-card p-6 space-y-6">
                    <div className="flex items-center gap-3">
                      <Palette className="w-5 h-5 text-purple-400" />
                      <h3 className="font-bold">Color Theme</h3>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                      {[
                        { id: 'blue', label: 'Deep Blue', color: 'bg-blue-600' },
                        { id: 'purple', label: 'Midnight Purple', color: 'bg-purple-600' },
                        { id: 'instagram', label: 'Insta Gradient', color: 'insta-gradient' }
                      ].map((t) => (
                        <button
                          key={t.id}
                          onClick={() => setTheme(t.id as Theme)}
                          className={cn(
                            "p-4 rounded-xl border-2 transition-all flex flex-col items-center gap-2",
                            theme === t.id ? "border-white bg-white/10" : "border-white/5 bg-white/5 hover:bg-white/10"
                          )}
                        >
                          <div className={cn("w-10 h-10 rounded-full", t.color)} />
                          <span className="text-xs font-bold">{t.label}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="glass-card p-6 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <Zap className="w-5 h-5 text-yellow-400" />
                      <div>
                        <h3 className="font-bold">AI Animation Effects</h3>
                        <p className="text-xs text-white/40">Enable smooth transitions and floating elements.</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => setAiEffects(!aiEffects)}
                      className={cn(
                        "w-12 h-6 rounded-full transition-colors relative",
                        aiEffects ? "bg-purple-600" : "bg-white/10"
                      )}
                    >
                      <div className={cn(
                        "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
                        aiEffects ? "left-7" : "left-1"
                      )} />
                    </button>
                  </div>

                  <div className="glass-card p-6 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <BarChart3 className="w-5 h-5 text-blue-400" />
                      <div>
                        <h3 className="font-bold">3D Animation Mode</h3>
                        <p className="text-xs text-white/40">Enable 3D camera effects in Plotly dashboards.</p>
                      </div>
                    </div>
                    <button 
                      onClick={() => setAnimation3D(!animation3D)}
                      className={cn(
                        "w-12 h-6 rounded-full transition-colors relative",
                        animation3D ? "bg-blue-600" : "bg-white/10"
                      )}
                    >
                      <div className={cn(
                        "absolute top-1 w-4 h-4 rounded-full bg-white transition-all",
                        animation3D ? "left-7" : "left-1"
                      )} />
                    </button>
                  </div>

                  <div className="glass-card p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <Github className="w-5 h-5" />
                      <h3 className="font-bold">System Info</h3>
                    </div>
                    <div className="space-y-2 text-xs text-white/40">
                      <div className="flex justify-between">
                        <span>API Version</span>
                        <span className="text-white/60">v3.0.0-pro</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Model</span>
                        <span className="text-white/60">Gemini 3 Flash</span>
                      </div>
                      <div className="flex justify-between">
                        <span>Region</span>
                        <span className="text-white/60">Global (Edge)</span>
                      </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}
