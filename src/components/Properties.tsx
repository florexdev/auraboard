import React from 'react';
import type { WhiteboardElement } from '../types';

interface PropertiesProps {
  selectedElement: WhiteboardElement | null;
  strokeColor: string;
  fillColor: string;
  strokeWidth: number;
  strokeStyle: 'solid' | 'dashed';
  fillStyle: 'none' | 'solid' | 'semi';
  opacity: number;
  onChangeProperty: (key: string, value: any) => void;
}

const PRESET_COLORS = [
  '#ffffff', // White
  '#9ca3af', // Gray
  '#f87171', // Red
  '#fb923c', // Orange
  '#fbbf24', // Yellow
  '#34d399', // Emerald
  '#22d3ee', // Cyan
  '#60a5fa', // Blue
  '#818cf8', // Indigo
  '#c084fc', // Purple
  '#f472b6', // Pink
];

export const Properties: React.FC<PropertiesProps> = ({
  selectedElement,
  strokeColor,
  fillColor,
  strokeWidth,
  strokeStyle,
  fillStyle,
  opacity,
  onChangeProperty,
}) => {
  const currentStrokeColor = selectedElement ? selectedElement.strokeColor : strokeColor;
  const currentFillColor = selectedElement ? selectedElement.fillColor : fillColor;
  const currentStrokeWidth = selectedElement ? selectedElement.strokeWidth : strokeWidth;
  const currentStrokeStyle = selectedElement ? selectedElement.strokeStyle : strokeStyle;
  const currentFillStyle = selectedElement ? selectedElement.fillStyle : fillStyle;
  const currentOpacity = selectedElement ? selectedElement.opacity : opacity;

  const handlePropChange = (key: string, value: any) => {
    onChangeProperty(key, value);
  };

  return (
    <div className="properties-panel glass-panel">
      <div className="properties-title">
        {selectedElement ? 'Element Properties' : 'Default Styling'}
      </div>

      {/* Stroke Color */}
      <div className="prop-group">
        <label className="prop-label">Stroke Color</label>
        <div className="color-palette">
          {PRESET_COLORS.map((color) => (
            <button
              key={color}
              className={`color-preset ${currentStrokeColor === color ? 'selected' : ''}`}
              style={{ backgroundColor: color }}
              onClick={() => handlePropChange('strokeColor', color)}
              title={color}
            />
          ))}
          <div className="color-picker-wrapper">
            <input
              type="color"
              value={currentStrokeColor.startsWith('#') ? currentStrokeColor : '#ffffff'}
              onChange={(e) => handlePropChange('strokeColor', e.target.value)}
              title="Custom stroke color"
            />
          </div>
        </div>
      </div>

      {/* Fill Style */}
      <div className="prop-group">
        <label className="prop-label">Fill Type</label>
        <div className="segmented-control">
          <button
            className={currentFillStyle === 'none' ? 'active' : ''}
            onClick={() => handlePropChange('fillStyle', 'none')}
          >
            None
          </button>
          <button
            className={currentFillStyle === 'semi' ? 'active' : ''}
            onClick={() => handlePropChange('fillStyle', 'semi')}
          >
            Semi
          </button>
          <button
            className={currentFillStyle === 'solid' ? 'active' : ''}
            onClick={() => handlePropChange('fillStyle', 'solid')}
          >
            Solid
          </button>
        </div>
      </div>

      {/* Fill Color */}
      {currentFillStyle !== 'none' && (
        <div className="prop-group">
          <label className="prop-label">Fill Color</label>
          <div className="color-palette">
            {PRESET_COLORS.map((color) => (
              <button
                key={color}
                className={`color-preset ${currentFillColor === color ? 'selected' : ''}`}
                style={{ backgroundColor: color }}
                onClick={() => handlePropChange('fillColor', color)}
                title={color}
              />
            ))}
            <div className="color-picker-wrapper">
              <input
                type="color"
                value={currentFillColor.startsWith('#') ? currentFillColor : '#818cf8'}
                onChange={(e) => handlePropChange('fillColor', e.target.value)}
                title="Custom fill color"
              />
            </div>
          </div>
        </div>
      )}

      {/* Stroke Width */}
      <div className="prop-group">
        <label className="prop-label">Stroke Width</label>
        <div className="segmented-control">
          <button
            className={currentStrokeWidth === 2 ? 'active' : ''}
            onClick={() => handlePropChange('strokeWidth', 2)}
          >
            Thin
          </button>
          <button
            className={currentStrokeWidth === 4 ? 'active' : ''}
            onClick={() => handlePropChange('strokeWidth', 4)}
          >
            Medium
          </button>
          <button
            className={currentStrokeWidth === 6 ? 'active' : ''}
            onClick={() => handlePropChange('strokeWidth', 6)}
          >
            Thick
          </button>
        </div>
      </div>

      {/* Stroke Style */}
      <div className="prop-group">
        <label className="prop-label">Stroke Style</label>
        <div className="segmented-control">
          <button
            className={currentStrokeStyle === 'solid' ? 'active' : ''}
            onClick={() => handlePropChange('strokeStyle', 'solid')}
          >
            Solid
          </button>
          <button
            className={currentStrokeStyle === 'dashed' ? 'active' : ''}
            onClick={() => handlePropChange('strokeStyle', 'dashed')}
          >
            Dashed
          </button>
        </div>
      </div>

      {/* Opacity */}
      <div className="prop-group">
        <div className="prop-label-row">
          <label className="prop-label">Opacity</label>
          <span className="prop-value">{Math.round(currentOpacity * 100)}%</span>
        </div>
        <input
          type="range"
          min="0.1"
          max="1.0"
          step="0.1"
          value={currentOpacity}
          onChange={(e) => handlePropChange('opacity', parseFloat(e.target.value))}
          className="prop-slider"
        />
      </div>
    </div>
  );
};
