import React, { useEffect, useRef } from 'react';
import { LogMessage } from '../types';

interface ChatLogProps {
  messages: LogMessage[];
}

export const ChatLog: React.FC<ChatLogProps> = ({ messages }) => {
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  return (
    <div className="h-64 flex flex-col gap-4 overflow-y-auto pr-2 font-mono">
      {messages.length === 0 && (
        <div className="text-cyan-800 text-center text-xs mt-10 tracking-widest opacity-50">
          // AWAITING INPUT PROTOCOLS...
        </div>
      )}
      {messages.map((msg) => (
        <div 
          key={msg.id} 
          className={`flex flex-col ${msg.role === 'user' ? 'items-end' : 'items-start'}`}
        >
          <div className="flex items-center gap-2 mb-1 opacity-70">
             <div className={`w-1 h-1 rounded-none ${msg.role === 'user' ? 'bg-cyan-500' : 'bg-cyan-300'}`}></div>
             <span className={`text-[9px] uppercase font-bold tracking-widest ${
                 msg.role === 'user' ? 'text-cyan-600' : msg.role === 'model' ? 'text-cyan-400' : 'text-yellow-600'
             }`}>
                {msg.role === 'model' ? 'A1 Brain' : msg.role === 'user' ? 'SIR' : 'SYSTEM'}
             </span>
          </div>
          <div 
            className={`p-3 text-xs max-w-[90%] border-l-2 relative ${
              msg.role === 'user' 
                ? 'bg-cyan-950/20 border-cyan-700 text-cyan-100' 
                : msg.role === 'model' 
                  ? 'bg-cyan-900/10 border-cyan-400 text-cyan-300 shadow-[0_0_15px_rgba(34,211,238,0.05)]'
                  : 'bg-yellow-900/10 border-yellow-700 text-yellow-500'
            }`}
            style={{ clipPath: msg.role === 'model' ? 'polygon(0 0, 100% 0, 100% 100%, 10px 100%, 0 calc(100% - 10px))' : 'none' }}
          >
            {msg.text}

            {/* Grounding / Search Sources */}
            {msg.groundingMetadata?.groundingChunks && msg.groundingMetadata.groundingChunks.length > 0 && (
              <div className="mt-3 pt-2 border-t border-cyan-900/50">
                <p className="text-[9px] text-cyan-600 font-bold mb-1 tracking-wider">// DATA SOURCES:</p>
                <div className="flex flex-wrap gap-2">
                  {msg.groundingMetadata.groundingChunks.map((chunk, idx) => (
                    <React.Fragment key={idx}>
                      {chunk.web?.uri && (
                        <a 
                          href={chunk.web.uri} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-[9px] text-cyan-400 hover:bg-cyan-900/50 px-2 py-1 border border-cyan-800/50 hover:border-cyan-500 transition-colors uppercase tracking-tight truncate max-w-[150px]"
                        >
                          {chunk.web.title || 'UNKNOWN_SOURCE'}
                        </a>
                      )}
                      {chunk.maps?.uri && (
                        <a 
                          href={chunk.maps.uri} 
                          target="_blank" 
                          rel="noopener noreferrer"
                          className="text-[9px] text-green-400 hover:bg-green-900/30 px-2 py-1 border border-green-800/50 hover:border-green-500 transition-colors uppercase tracking-tight flex items-center gap-1"
                        >
                          <span>◎</span>
                          {chunk.maps.title || 'LOC_DATA'}
                        </a>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      ))}
      <div ref={bottomRef} />
    </div>
  );
};