import React, { useState } from 'react';

interface ChatInputProps {
  onSend: (text: string) => void;
  disabled?: boolean;
}

export const ChatInput: React.FC<ChatInputProps> = ({ onSend, disabled }) => {
  const [text, setText] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (text.trim() && !disabled) {
      onSend(text);
      setText('');
    }
  };

  return (
    <form onSubmit={handleSubmit} className="w-full flex gap-2">
      <div className="relative flex-grow group">
        <input
          type="text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          disabled={disabled}
          placeholder={disabled ? "ESTABLISHING UPLINK..." : "ENTER COMMAND..."}
          className="w-full bg-black border border-cyan-800 px-4 py-2 text-cyan-100 placeholder-cyan-900 focus:outline-none focus:border-cyan-400 focus:bg-cyan-950/10 transition-all font-mono text-xs tracking-widest cut-corner-br"
        />
        {/* Animated accent line */}
        <div className="absolute bottom-0 left-0 h-[1px] bg-cyan-500 w-0 group-focus-within:w-full transition-all duration-500"></div>
      </div>
      <button
        type="submit"
        disabled={disabled || !text.trim()}
        className="px-4 bg-cyan-900/20 border border-cyan-700 text-cyan-400 hover:bg-cyan-600 hover:text-black hover:border-cyan-400 transition-all disabled:opacity-50 disabled:cursor-not-allowed font-bold uppercase text-[10px] tracking-widest"
        style={{ clipPath: 'polygon(10px 0, 100% 0, 100% 100%, 0 100%)' }}
      >
        TRANSMIT
      </button>
    </form>
  );
};