import React from 'react';
import { ChatMode } from '../hooks/useChat';
import { playUISound } from '../utils/audioUtils';

interface ControlPanelProps {
  connected: boolean;
  onConnect: () => void;
  onDisconnect: () => void;
  onToggleLogs: () => void;
  logsVisible: boolean;
  micSensitivity: number;
  onSensitivityChange: (val: number) => void;
  chatMode: ChatMode;
  onChatModeChange: (mode: ChatMode) => void;
  onGetNews: () => void;
}

export const ControlPanel: React.FC<ControlPanelProps> = ({ 
  connected, 
  onConnect, 
  onDisconnect,
  onToggleLogs,
  logsVisible,
  micSensitivity,
  onSensitivityChange,
  chatMode,
  onChatModeChange,
  onGetNews
}) => {
  return (
    <div className="flex flex-col md:flex-row items-end md:items-center gap-4 p-6 bg-cyan-950/20 border-t border-b border-cyan-500/30 backdrop-blur-sm cut-corner-br relative w-full max-w-4xl justify-between">
      
      {/* Decorative Lines */}
      <div className="absolute top-0 left-0 w-4 h-full border-l border-cyan-500/50"></div>
      <div className="absolute top-0 right-0 w-4 h-full border-r border-cyan-500/50"></div>

      <div className="flex items-center gap-4">
        {/* Logs Toggle */}
        <button 
            onClick={() => { playUISound('click'); onToggleLogs(); }}
            className={`px-4 py-2 font-bold text-[10px] tracking-widest transition-all duration-300 cut-corner border-l-2 ${
            logsVisible 
                ? 'border-cyan-400 bg-cyan-500/20 text-cyan-300 shadow-[0_0_10px_rgba(34,211,238,0.2)]' 
                : 'border-cyan-800 bg-transparent text-cyan-700 hover:text-cyan-500 hover:border-cyan-500'
            }`}
        >
            {logsVisible ? 'HIDE LOGS' : 'SHOW LOGS'}
        </button>

        {/* News Button */}
        <button 
            onClick={() => { playUISound('click'); onGetNews(); }}
            className="px-4 py-2 cut-corner border border-cyan-800/50 bg-cyan-900/10 text-cyan-500 font-bold text-[10px] tracking-widest transition-all duration-300 hover:bg-cyan-500/20 hover:text-cyan-200 hover:border-cyan-400"
        >
            FETCH NEWS
        </button>
      </div>

      <div className="flex items-center gap-8">
          {/* Mic Sensitivity Control */}
          <div className="flex flex-col gap-1 w-[120px]">
            <div className="flex justify-between items-center text-[8px] text-cyan-600 tracking-wider font-bold">
                <span>MIC GAIN</span>
                <span>{micSensitivity}%</span>
            </div>
            <input 
                type="range" 
                min="0" 
                max="100" 
                value={micSensitivity} 
                onChange={(e) => {
                    if (Math.abs(Number(e.target.value) - micSensitivity) > 5) playUISound('click');
                    onSensitivityChange(Number(e.target.value));
                }}
                className="w-full h-1 bg-cyan-900/50 rounded-none appearance-none cursor-pointer [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:w-2 [&::-webkit-slider-thumb]:h-2 [&::-webkit-slider-thumb]:bg-cyan-400 [&::-webkit-slider-thumb]:shadow-[0_0_5px_#22d3ee] [&::-webkit-slider-thumb]:rounded-none"
            />
          </div>

          {/* Neural Model Selector */}
          <div className="flex flex-col gap-1">
            <span className="text-[8px] text-cyan-600 tracking-wider font-bold text-right">NEURAL MODEL</span>
            <div className="flex gap-1">
                <button 
                    onClick={() => { playUISound('click'); onChatModeChange('lite'); }}
                    className={`w-12 py-1 text-[9px] font-bold transition-all border-b-2 ${
                        chatMode === 'lite' ? 'border-cyan-400 text-cyan-300 bg-cyan-500/10' : 'border-transparent text-cyan-800 hover:text-cyan-600'
                    }`}
                >
                    LITE
                </button>
                <button 
                    onClick={() => { playUISound('click'); onChatModeChange('grounded'); }}
                    className={`w-12 py-1 text-[9px] font-bold transition-all border-b-2 ${
                        chatMode === 'grounded' ? 'border-green-400 text-green-300 bg-green-500/10' : 'border-transparent text-cyan-800 hover:text-green-600'
                    }`}
                >
                    DATA
                </button>
                <button 
                    onClick={() => { playUISound('click'); onChatModeChange('thinking'); }}
                    className={`w-12 py-1 text-[9px] font-bold transition-all border-b-2 ${
                        chatMode === 'thinking' ? 'border-purple-400 text-purple-300 bg-purple-500/10' : 'border-transparent text-cyan-800 hover:text-purple-600'
                    }`}
                >
                    CORE
                </button>
            </div>
          </div>
      </div>

      {/* Main Connect Button */}
      <div className="relative group">
        <div className={`absolute -inset-1 blur opacity-30 group-hover:opacity-70 transition duration-500 ${connected ? 'bg-red-500' : 'bg-cyan-400'}`}></div>
        {!connected ? (
            <button 
                onClick={() => { playUISound('click'); onConnect(); }}
                className="relative cut-corner px-8 py-3 bg-black border border-cyan-500 text-cyan-400 font-bold tracking-[0.2em] transition-all hover:bg-cyan-950 hover:text-white"
            >
                INITIALIZE
            </button>
        ) : (
            <button 
                onClick={() => { playUISound('click'); onDisconnect(); }}
                className="relative cut-corner px-8 py-3 bg-black border border-red-600 text-red-500 font-bold tracking-[0.2em] transition-all hover:bg-red-950 hover:text-white"
            >
                TERMINATE
            </button>
        )}
      </div>

    </div>
  );
};