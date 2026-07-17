import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { KeyRound, X, Check, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { hermesClient } from '../hermes';

interface ApiKeyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onConfigured: () => void;
}

export default function ApiKeyModal({ isOpen, onClose, onConfigured }: ApiKeyModalProps) {
  const [apiKey, setApiKey] = useState('');
  const [showKey, setShowKey] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!apiKey.trim()) {
      setError('Please enter an API key');
      return;
    }
    setSaving(true);
    setError('');
    try {
      await hermesClient.configure(apiKey.trim());
      setSuccess(true);
      onConfigured();
      setTimeout(() => {
        onClose();
        setSuccess(false);
        setApiKey('');
      }, 1500);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to configure API key');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="absolute inset-0 bg-black/60 backdrop-blur-sm"
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.15 }}
            className="relative w-full max-w-md mx-4"
          >
            <div className="bg-cyber-panel border border-slate-800 rounded-xl shadow-2xl overflow-hidden">
              <div className="flex items-center justify-between p-4 border-b border-slate-800">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-cyan-500 to-blue-600 flex items-center justify-center">
                    <KeyRound className="w-4 h-4 text-white" />
                  </div>
                  <span className="font-display font-bold text-sm text-white">API Configuration</span>
                </div>
                <button
                  onClick={onClose}
                  className="text-slate-500 hover:text-white transition p-1"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleSave} className="p-4 space-y-4">
                {success ? (
                  <div className="flex items-center gap-2.5 p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-mono">
                    <Check className="w-4 h-4 shrink-0" />
                    Gemini API key configured successfully
                  </div>
                ) : (
                  <>
                    <p className="text-xs text-slate-400 font-mono leading-relaxed">
                      Enter your <span className="text-cyber-cyan font-bold">Gemini API key</span> to enable real AI agent responses. 
                      Get a key at{' '}
                      <a
                        href="https://aistudio.google.com/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-cyber-cyan hover:underline"
                      >
                        aistudio.google.com
                      </a>
                    </p>

                    <div className="space-y-1.5">
                      <label className="text-[10px] font-mono text-slate-500 uppercase tracking-widest font-bold">
                        Gemini API Key
                      </label>
                      <div className="relative">
                        <input
                          type={showKey ? 'text' : 'password'}
                          value={apiKey}
                          onChange={(e) => { setApiKey(e.target.value); setError(''); }}
                          placeholder="AIzaSy..."
                          className="w-full bg-slate-950 border border-slate-800 rounded-lg px-3 py-2.5 pr-10 text-xs text-white placeholder-slate-500 font-mono focus:outline-none focus:border-cyber-cyan/50"
                          autoFocus
                        />
                        <button
                          type="button"
                          onClick={() => setShowKey(!showKey)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition"
                        >
                          {showKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>

                    {error && (
                      <div className="flex items-center gap-2 p-2.5 rounded-lg bg-red-500/10 border border-red-500/30 text-red-400 text-[11px] font-mono">
                        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                        {error}
                      </div>
                    )}

                    <div className="flex gap-2 pt-1">
                      <button
                        type="button"
                        onClick={onClose}
                        className="flex-1 px-3 py-2 rounded-lg text-xs font-mono font-bold text-slate-400 hover:text-white bg-slate-900 hover:bg-slate-800 border border-slate-800 transition"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        disabled={saving || !apiKey.trim()}
                        className="flex-1 px-3 py-2 rounded-lg text-xs font-mono font-bold bg-cyber-cyan hover:bg-cyber-teal disabled:bg-slate-800 disabled:text-slate-600 text-slate-950 transition flex items-center justify-center gap-1.5"
                      >
                        {saving ? (
                          <span className="w-3.5 h-3.5 border-2 border-slate-950 border-t-transparent rounded-full animate-spin" />
                        ) : (
                          <KeyRound className="w-3.5 h-3.5" />
                        )}
                        {saving ? 'Configuring...' : 'Save Key'}
                      </button>
                    </div>
                  </>
                )}
              </form>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
