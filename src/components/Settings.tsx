import React, { useState } from 'react';
import type { AISettings } from '../types';
import { Settings as SettingsIcon, X, Eye, EyeOff, Save } from 'lucide-react';

interface SettingsProps {
  settings: AISettings;
  onChangeSettings: (settings: AISettings) => void;
  isOpen: boolean;
  onClose: () => void;
}

const MODELS = [
  { id: 'poolside/laguna-xs-2.1:free', name: 'Poolside Laguna XS 2.1 (Free)' },
  { id: 'cohere/north-mini-code:free', name: 'Cohere North Mini Code (Free)' },
  { id: 'nvidia/nemotron-nano-9b-v2:free', name: 'NVIDIA Nemotron Nano 9B V2 (Free)' },
];

export const Settings: React.FC<SettingsProps> = ({
  settings,
  onChangeSettings,
  isOpen,
  onClose,
}) => {
  const [apiKey, setApiKey] = useState(settings.apiKey);
  const [model, setModel] = useState(settings.model);
  const [systemPrompt, setSystemPrompt] = useState(settings.systemPrompt);
  const [showKey, setShowKey] = useState(false);

  if (!isOpen) return null;

  const handleSave = () => {
    onChangeSettings({
      apiKey: apiKey.trim(),
      model,
      systemPrompt,
    });
    onClose();
  };

  return (
    <div className="board-sidebar-overlay">
      <div className="board-sidebar glass-panel">
        <div className="sidebar-header">
          <div className="header-title">
            <SettingsIcon size={20} className="icon-purple" />
            <h3>AI Configuration</h3>
          </div>
          <button onClick={onClose} className="close-btn">
            <X size={18} />
          </button>
        </div>

        <div className="settings-content">
          <div className="settings-group">
            <label>OpenRouter API Key</label>
            <div className="api-key-input-container">
              <input
                type={showKey ? 'text' : 'password'}
                placeholder="sk-or-v1-..."
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
              />
              <button
                type="button"
                className="eye-btn"
                onClick={() => setShowKey(!showKey)}
              >
                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>
            <p className="settings-help">
              Get your key from{' '}
              <a href="https://openrouter.ai/keys" target="_blank" rel="noreferrer">
                openrouter.ai/keys
              </a>
              . Stored locally.
            </p>
          </div>

          <div className="settings-group">
            <label>AI Model</label>
            <select value={model} onChange={(e) => setModel(e.target.value)}>
              {MODELS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="settings-group">
            <label>Default AI Persona / Context</label>
            <textarea
              rows={6}
              value={systemPrompt}
              onChange={(e) => setSystemPrompt(e.target.value)}
              placeholder="System prompt instructions..."
            />
          </div>

          <button onClick={handleSave} className="save-settings-btn active">
            <Save size={16} style={{ marginRight: '8px' }} />
            Save Configuration
          </button>
        </div>
      </div>
    </div>
  );
};
