import React, { useState, useRef, useEffect } from 'react';
import type { AISettings, WhiteboardElement } from '../types';
import { Sparkles, Send, Trash2, ArrowUpRight, Cpu, Eye } from 'lucide-react';
import { callOpenRouter, generateElementsFromPrompt } from '../utils/openrouter';

interface AISidebarProps {
  isOpen: boolean;
  settings: AISettings;
  elements: WhiteboardElement[];
  selectedElements: WhiteboardElement[];
  onAddElements: (newElements: WhiteboardElement[]) => void;
  onClearSelection: () => void;
}

interface Message {
  role: 'user' | 'assistant' | 'system';
  content: string;
  isAction?: boolean;
}

export const AISidebar: React.FC<AISidebarProps> = ({
  isOpen,
  settings,
  elements,
  selectedElements,
  onAddElements,
  onClearSelection,
}) => {
  const [messages, setMessages] = useState<Message[]>([
    {
      role: 'assistant',
      content:
        "Hello! I am your AI Design Assistant. I can generate flowcharts, mind maps, explain your selection, or answer layout questions. How can I help you today?",
    },
  ]);
  const [inputValue, setInputValue] = useState('');
  const [loading, setLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Auto-scroll chat to bottom
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  if (!isOpen) return null;

  const handleSendChat = async () => {
    if (!inputValue.trim() || loading) return;

    if (!settings.apiKey) {
      setMessages((prev) => [
        ...prev,
        { role: 'user', content: inputValue },
        {
          role: 'system',
          content: 'Error: OpenRouter API key is missing. Please click the Settings gear at the top right to configure your API key.',
        },
      ]);
      setInputValue('');
      return;
    }

    const userMsg = inputValue.trim();
    setMessages((prev) => [...prev, { role: 'user', content: userMsg }]);
    setInputValue('');
    setLoading(true);

    try {
      // Build context of elements
      const boardContext = elements.map(el => {
        return `- Element ID: ${el.id}, Type: ${el.type}, Bounds: (${Math.round(el.x1)},${Math.round(el.y1)}) to (${Math.round(el.x2)},${Math.round(el.y2)})${el.text ? `, Label/Text: "${el.text}"` : ''}${el.startConnectedTo ? `, Connected from: ${el.startConnectedTo}` : ''}${el.endConnectedTo ? `, Connected to: ${el.endConnectedTo}` : ''}`;
      }).join('\n');

      const chatHistory = messages
        .filter(m => m.role !== 'system')
        .map(m => ({ role: m.role, content: m.content }));

      const systemPromptWithContext = `${settings.systemPrompt}\n\nCURRENT BOARD STATE:\nYou are assisting the user with a whiteboard. The board contains ${elements.length} elements:\n${boardContext || 'No elements on the board yet.'}`;

      const apiMessages = [
        { role: 'system', content: systemPromptWithContext },
        ...chatHistory,
        { role: 'user', content: userMsg }
      ];

      const reply = await callOpenRouter(settings, apiMessages);
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'system', content: `Error: ${err.message || 'Failed to call OpenRouter API.'}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerateDiagram = async () => {
    if (!inputValue.trim() || loading) return;

    if (!settings.apiKey) {
      alert('OpenRouter API key is missing. Please set it in Settings.');
      return;
    }

    const userPrompt = inputValue.trim();
    setMessages((prev) => [...prev, { role: 'user', content: `Generate diagram for: ${userPrompt}` }]);
    setInputValue('');
    setLoading(true);

    try {
      const generated = await generateElementsFromPrompt(settings, userPrompt);
      if (generated.length > 0) {
        onAddElements(generated);
        setMessages((prev) => [
          ...prev,
          {
            role: 'assistant',
            content: `I have generated a diagram with ${generated.length} elements (shapes and connection arrows) and rendered it directly to the canvas center.`,
            isAction: true,
          },
        ]);
      } else {
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: 'AI completed successfully but no elements were returned.' },
        ]);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'system', content: `Error during generation: ${err.message || 'Failed to generate layout.'}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleExplainSelection = async () => {
    if (selectedElements.length === 0 || loading) return;

    if (!settings.apiKey) {
      alert('OpenRouter API key is missing. Please set it in Settings.');
      return;
    }

    setLoading(true);
    const selectionDescriptions = selectedElements.map(el => {
      return `- Type: ${el.type}, Coordinates: (${Math.round(el.x1)},${Math.round(el.y1)}) to (${Math.round(el.x2)},${Math.round(el.y2)})${el.text ? `, Text: "${el.text}"` : ''}`;
    }).join('\n');

    setMessages((prev) => [
      ...prev,
      { role: 'user', content: `Explain this selected drawing:\n${selectionDescriptions}` },
    ]);

    try {
      const prompt = `You are a visual design assistant. The user has selected ${selectedElements.length} elements on their whiteboard:\n${selectionDescriptions}\n\nPlease analyze these elements, explain what this drawing represents, and suggest changes or refinements to improve this layout or concept.`;
      
      const apiMessages = [
        { role: 'system', content: settings.systemPrompt },
        { role: 'user', content: prompt }
      ];

      const reply = await callOpenRouter(settings, apiMessages);
      setMessages((prev) => [...prev, { role: 'assistant', content: reply }]);
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'system', content: `Error analyzing selection: ${err.message}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleTidySelection = async () => {
    if (selectedElements.length === 0 || loading) return;

    if (!settings.apiKey) {
      alert('OpenRouter API key is missing. Please set it in Settings.');
      return;
    }

    setLoading(true);
    setMessages((prev) => [
      ...prev,
      { role: 'user', content: 'Tidy up this selection (replace sketchy elements with clean shapes)' },
    ]);

    try {
      const selectionContext = selectedElements.map(el => {
        return `Element ID: ${el.id}, Type: ${el.type}, Coordinates: (${el.x1},${el.y1}) to (${el.x2},${el.y2})${el.text ? `, Text: "${el.text}"` : ''}${el.points ? `, Path points count: ${el.points.length}` : ''}`;
      }).join('\n');

      const systemInstruction = `You are a design optimization system. The user has a set of messy/sketchy drawing elements on a whiteboard:
${selectionContext}

Your goal is to output a clean, aligned, and neat replacement JSON array of shapes (e.g. perfect rectangles, circles, texts, and arrows).
Return ONLY the JSON array, no explanation, no markdown tags. Each item should have the SAME structural schema:
{
  "id": "matching string ID or new ID if added",
  "type": "rectangle" | "ellipse" | "arrow" | "text",
  "x1": number,
  "y1": number,
  "x2": number,
  "y2": number,
  "text": string (optional),
  "strokeColor": "#ffffff",
  "fillColor": "transparent",
  "strokeWidth": 2,
  "strokeStyle": "solid",
  "fillStyle": "none",
  "opacity": 1
}`;

      const apiMessages = [
        { role: 'system', content: systemInstruction },
        { role: 'user', content: 'Optimize these coordinates and output a tidy JSON replacement.' }
      ];

      const content = await callOpenRouter(settings, apiMessages);
      let jsonString = content.trim();
      if (jsonString.startsWith('```')) {
        jsonString = jsonString.replace(/^```json\s*/, '').replace(/```$/, '');
      }
      jsonString = jsonString.trim();

      const replacements = JSON.parse(jsonString) as WhiteboardElement[];

      if (replacements && Array.isArray(replacements)) {
        // Delete old elements, add new ones (this will be handled by the parent state callback via adding them)
        onAddElements(replacements);
        onClearSelection();
        setMessages((prev) => [
          ...prev,
          { role: 'assistant', content: 'I have replaced the selection with neatly aligned and formatted shapes.', isAction: true },
        ]);
      }
    } catch (err: any) {
      setMessages((prev) => [
        ...prev,
        { role: 'system', content: `Could not tidy selection: ${err.message || 'Invalid output format from AI.'}` },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleClearChat = () => {
    setMessages([
      {
        role: 'assistant',
        content: "Chat cleared. What diagramming or AI assistance do you need?",
      },
    ]);
  };

  return (
    <div className="ai-sidebar-container glass-panel">
      <div className="sidebar-header">
        <div className="header-title">
          <Sparkles size={20} className="icon-purple icon-spin" />
          <h3>AI Design Assistant</h3>
        </div>
        <button onClick={handleClearChat} className="icon-btn-danger" title="Clear Chat">
          <Trash2 size={16} />
        </button>
      </div>

      {/* Messages Window */}
      <div className="ai-messages-window">
        {messages.map((msg, index) => (
          <div
            key={index}
            className={`chat-message-bubble ${
              msg.role === 'user'
                ? 'chat-user'
                : msg.role === 'system'
                ? 'chat-system'
                : 'chat-assistant'
            } ${msg.isAction ? 'chat-action-bubble' : ''}`}
          >
            {msg.role === 'assistant' && (
              <div className="bubble-avatar">
                <Cpu size={14} />
              </div>
            )}
            <div className="bubble-text">{msg.content}</div>
          </div>
        ))}
        {loading && (
          <div className="chat-message-bubble chat-assistant loading-bubble">
            <div className="bubble-avatar">
              <Cpu size={14} className="spinning" />
            </div>
            <div className="loading-dots">
              <span>.</span>
              <span>.</span>
              <span>.</span>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Selection Help Panel */}
      {selectedElements.length > 0 && (
        <div className="selection-help-panel glass-panel">
          <div className="selection-count">
            Selected: <strong>{selectedElements.length}</strong> element(s)
          </div>
          <div className="selection-actions">
            <button onClick={handleExplainSelection} disabled={loading} className="action-tag">
              <Eye size={12} style={{ marginRight: '4px' }} />
              Explain
            </button>
            <button onClick={handleTidySelection} disabled={loading} className="action-tag">
              <Sparkles size={12} style={{ marginRight: '4px' }} />
              Tidy Sketch
            </button>
          </div>
        </div>
      )}

      {/* Form Controls */}
      <div className="ai-input-wrapper">
        <div className="quick-actions-bar">
          <button
            onClick={handleGenerateDiagram}
            disabled={!inputValue.trim() || loading}
            className="quick-action-btn"
            title="Type a prompt (e.g. 'flowchart of web login') and click to render it as shapes"
          >
            <ArrowUpRight size={14} />
            Generate Board Shapes
          </button>
        </div>
        <div className="input-row">
          <input
            type="text"
            placeholder={
              selectedElements.length > 0
                ? "Ask about selection or generate..."
                : "Type message or shape prompt..."
            }
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && handleSendChat()}
            disabled={loading}
          />
          <button
            onClick={handleSendChat}
            disabled={!inputValue.trim() || loading}
            className="send-message-btn active"
          >
            <Send size={16} />
          </button>
        </div>
      </div>
    </div>
  );
};
