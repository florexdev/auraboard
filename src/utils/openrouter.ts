import type { WhiteboardElement, AISettings } from '../types';

const OPENROUTER_API_URL = 'https://openrouter.ai/api/v1/chat/completions';

export const callOpenRouter = async (
  settings: AISettings,
  messages: { role: string; content: string }[]
): Promise<string> => {
  if (!settings.apiKey) {
    throw new Error('OpenRouter API key is missing. Please set it in the Settings panel.');
  }

  const response = await fetch(OPENROUTER_API_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${settings.apiKey}`,
      'HTTP-Referer': window.location.origin,
      'X-Title': 'Antigravity AI-Board',
    },
    body: JSON.stringify({
      model: settings.model || 'meta-llama/llama-3-8b-instruct:free',
      messages,
      temperature: 0.7,
    }),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => ({}));
    throw new Error(errorData.error?.message || `Request failed with status ${response.status}`);
  }

  const data = await response.json();
  return data.choices[0].message.content || '';
};

export const generateElementsFromPrompt = async (
  settings: AISettings,
  prompt: string
): Promise<WhiteboardElement[]> => {
  const systemInstruction = `You are a design assistant that converts textual requests into structured flowcharts, mind maps, or diagrams.
You must output ONLY a raw JSON array of whiteboard elements. Do NOT output markdown formatting, no backticks, no explanation, no frontmatter. Just the JSON array.

Each element in the array must match this JSON schema:
{
  "id": "string (temporary ID e.g., 'node1', 'node2' to define connections)",
  "type": "string ('rectangle' | 'ellipse' | 'line' | 'arrow' | 'text')",
  "x1": "number (coordinate X1)",
  "y1": "number (coordinate Y1)",
  "x2": "number (coordinate X2)",
  "y2": "number (coordinate Y2)",
  "text": "string (optional - for shapes, this text is rendered centered inside the shape. For 'text' elements, this is the text itself)",
  "strokeColor": "string (hex format, e.g., '#818cf8', '#34d399', '#f87171', '#fbbf24', '#e2e8f0')",
  "fillColor": "string (hex format, matching strokeColor or separate color)",
  "strokeWidth": "number (2 or 4)",
  "strokeStyle": "string ('solid' | 'dashed')",
  "fillStyle": "string ('none' | 'solid' | 'semi')",
  "opacity": "number (0.8 or 1.0)",
  "startConnectedTo": "string (optional temporary ID of another element in this array)",
  "endConnectedTo": "string (optional temporary ID of another element in this array)"
}

Layout guidelines:
- Focus the diagram around x: 500, y: 300.
- Rectangles should typically be size 160x80 (e.g. x1: 420, y1: 260, x2: 580, y2: 340).
- Ellipses should typically be size 140x80.
- Place text inside the "text" property of rectangles and ellipses. Do not create separate text elements for labels that belong inside shapes.
- Connect related nodes with arrows using startConnectedTo and endConnectedTo. Ensure arrows have coordinates starting near the border of the start node and ending near the border of the end node.
- Use a beautiful, cohesive color scheme (like indigo for main components, emerald for successes, amber for warnings, slate for defaults).
- Ensure nodes have sufficient space and do not overlap.
- Draw at least 4 to 8 nodes to make a complete, detailed diagram representation.`;

  const messages = [
    { role: 'system', content: systemInstruction },
    { role: 'user', content: `Generate a visual diagram for: ${prompt}` },
  ];

  const content = await callOpenRouter(settings, messages);
  
  // Strip backticks if the model ignored instructions
  let jsonString = content.trim();
  if (jsonString.startsWith('```')) {
    jsonString = jsonString.replace(/^```json\s*/, '').replace(/```$/, '');
  }
  jsonString = jsonString.trim();

  try {
    const rawElements = JSON.parse(jsonString) as any[];
    
    // Map temporary string IDs to real UUIDs and wire connections
    const uuidMap = new Map<string, string>();
    const generateUUID = () => Math.random().toString(36).substring(2, 9);
    
    rawElements.forEach((el) => {
      if (el.id) {
        uuidMap.set(el.id, generateUUID());
      }
    });

    const parsedElements: WhiteboardElement[] = rawElements.map((el) => {
      const id = uuidMap.get(el.id) || generateUUID();
      const startConnectedTo = el.startConnectedTo ? uuidMap.get(el.startConnectedTo) : undefined;
      const endConnectedTo = el.endConnectedTo ? uuidMap.get(el.endConnectedTo) : undefined;

      // Calculate relative offsets if connected
      let startOffset = undefined;
      let endOffset = undefined;

      if (startConnectedTo) {
        const startEl = rawElements.find((raw) => raw.id === el.startConnectedTo);
        if (startEl) {
          const scx = (startEl.x1 + startEl.x2) / 2;
          const scy = (startEl.y1 + startEl.y2) / 2;
          startOffset = { x: el.x1 - scx, y: el.y1 - scy };
        }
      }

      if (endConnectedTo) {
        const endEl = rawElements.find((raw) => raw.id === el.endConnectedTo);
        if (endEl) {
          const ecx = (endEl.x1 + endEl.x2) / 2;
          const ecy = (endEl.y1 + endEl.y2) / 2;
          endOffset = { x: el.x2 - ecx, y: el.y2 - ecy };
        }
      }

      return {
        id,
        type: el.type || 'rectangle',
        x1: Number(el.x1),
        y1: Number(el.y1),
        x2: Number(el.x2),
        y2: Number(el.y2),
        text: el.text,
        strokeColor: el.strokeColor || '#ffffff',
        fillColor: el.fillColor || 'transparent',
        strokeWidth: Number(el.strokeWidth) || 2,
        strokeStyle: el.strokeStyle || 'solid',
        fillStyle: el.fillStyle || 'none',
        opacity: Number(el.opacity) || 1.0,
        startConnectedTo,
        endConnectedTo,
        startOffset,
        endOffset,
      };
    });

    return parsedElements;
  } catch (err) {
    console.error('Failed to parse AI elements JSON. Content was:', content);
    throw new Error('AI returned invalid format. Please try again with a slightly different prompt.');
  }
};
