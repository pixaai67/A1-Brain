import React, { useState, useEffect, useCallback, useRef } from 'react';
import { useLiveAPI } from './hooks/useLiveAPI';
import { useChat, ChatMode } from './hooks/useChat';
import { useVoiceCommands } from './hooks/useVoiceCommands';
import { HUD } from './components/HUD';
import { ChatLog } from './components/ChatLog';
import { ControlPanel } from './components/ControlPanel';
import { ChatInput } from './components/ChatInput';
import { LogMessage } from './types';
import { playUISound } from './utils/audioUtils';

// Safely get env variable without crashing if process is undefined
const getEnvApiKey = () => {
  try {
    return process.env.API_KEY;
  } catch (e) {
    return undefined;
  }
};

const App: React.FC = () => {
  const [apiKey, setApiKey] = useState<string | undefined>(getEnvApiKey());
  const [tempKey, setTempKey] = useState('');
  const [messages, setMessages] = useState<LogMessage[]>([]);
  const [showLogs, setShowLogs] = useState(false);
  const [micSensitivity, setMicSensitivity] = useState(90); // 0-100
  const [chatMode, setChatMode] = useState<ChatMode>('lite');
  const didMountRef = useRef(false);

  // Message Handlers
  const addMessage = useCallback((role: 'user' | 'model' | 'system', text: string) => {
    setMessages(prev => [...prev, {
      id: Math.random().toString(36).substring(7),
      role,
      text,
      timestamp: new Date()
    }]);
  }, []);

  const streamMessage = useCallback((role: 'user' | 'model', text: string) => {
    setMessages(prev => {
      const lastMsg = prev[prev.length - 1];
      if (lastMsg && lastMsg.role === role) {
        return [
          ...prev.slice(0, -1),
          { ...lastMsg, text: lastMsg.text + text }
        ];
      } else {
        return [...prev, {
          id: Math.random().toString(36).substring(7),
          role,
          text,
          timestamp: new Date()
        }];
      }
    });
  }, []);

  const updateLastMessageMetadata = useCallback((metadata: any) => {
    setMessages(prev => {
      const lastMsg = prev[prev.length - 1];
      if (lastMsg && lastMsg.role === 'model') {
         return [
             ...prev.slice(0, -1),
             { ...lastMsg, groundingMetadata: metadata }
         ]
      }
      return prev;
    });
  }, []);

  // Live API Hook
  const { 
    connected, 
    connect, 
    disconnect, 
    volume, 
    isSpeaking,
    setVolumeThreshold
  } = useLiveAPI(apiKey, { 
    onMessage: addMessage, 
    onStreamMessage: streamMessage,
    onMetadataUpdate: updateLastMessageMetadata
  });

  // Chat API Hook
  const { sendMessage } = useChat(apiKey, {
    onMessage: addMessage,
    onStreamMessage: streamMessage,
    onMetadataUpdate: updateLastMessageMetadata
  });

  // Handlers
  const handleSendMessage = useCallback((text: string) => {
      playUISound('click');
      sendMessage(text, chatMode);
  }, [sendMessage, chatMode]);

  const handleGetNews = useCallback(() => {
      setShowLogs(true); 
      sendMessage("Search for the latest top news headlines from reliable sources and list them with brief summaries.", 'grounded');
  }, [sendMessage]);

  useEffect(() => {
    const threshold = 0.1 * (1 - (micSensitivity / 100)) + 0.001;
    setVolumeThreshold(threshold);
  }, [micSensitivity, setVolumeThreshold]);

  // Connection Sounds
  useEffect(() => {
    if (!didMountRef.current) {
      didMountRef.current = true;
      return;
    }
    if (connected) {
      playUISound('startup');
    } else {
      playUISound('shutdown');
    }
  }, [connected]);

  const toggleLogs = useCallback(() => setShowLogs(prev => !prev), []);
  const handleShowLogs = useCallback(() => setShowLogs(true), []);
  const handleHideLogs = useCallback(() => setShowLogs(false), []);

  // Voice Commands
  const { listening: voiceCommandsListening, command: voiceCommand } = useVoiceCommands({
    onConnect: connect,
    onDisconnect: disconnect,
    onShowLogs: handleShowLogs,
    onHideLogs: handleHideLogs
  });

  // API Key Input Screen
  if (!apiKey) {
    return (
      <div className="w-screen h-screen bg-black flex flex-col items-center justify-center font-mono text-cyan-400 p-8 relative overflow-hidden">
        <div className="scanlines absolute inset-0 opacity-20 pointer-events-none"></div>
        <div className="relative z-10 max-w-md w-full bg-cyan-950/20 border border-cyan-500/50 p-8 cut-corner shadow-[0_0_50px_rgba(34,211,238,0.1)]">
           <h1 className="text-2xl font-bold tracking-[0.2em] mb-2 text-center drop-shadow-[0_0_5px_#22d3ee]">SECURITY CLEARANCE</h1>
           <p className="text-xs text-center text-cyan-600 tracking-widest mb-8">AUTHENTICATION REQUIRED</p>
           
           <div className="flex flex-col gap-4">
              <input 
                type="password" 
                value={tempKey}
                onChange={(e) => setTempKey(e.target.value)}
                placeholder="ENTER YOUR SECRET CODE"
                className="w-full bg-black border border-cyan-800 px-4 py-3 text-center text-cyan-100 placeholder-cyan-900 focus:outline-none focus:border-cyan-400 focus:shadow-[0_0_15px_rgba(34,211,238,0.2)] transition-all font-mono text-xs tracking-widest"
              />
              <button 
                onClick={() => {
                   if(tempKey.trim().length > 10) {
                     playUISound('click');
                     setApiKey(tempKey.trim());
                   }
                }}
                disabled={tempKey.length < 10}
                className="w-full py-3 bg-cyan-900/20 border border-cyan-500 text-cyan-400 font-bold tracking-[0.2em] hover:bg-cyan-500 hover:text-black transition-all disabled:opacity-50 disabled:cursor-not-allowed cut-corner-br"
              >
                ACCESS MAINFRAME
              </button>
           </div>
           <div className="mt-6 text-[9px] text-cyan-800 text-center">
              RESTRICTED ACCESS // STARK INDUSTRIES // A1 BRAIN PROTOCOL
           </div>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-screen h-screen bg-black overflow-hidden flex flex-col items-center justify-center font-mono selection:bg-cyan-900 selection:text-white">
      
      {/* Scanlines Overlay */}
      <div className="absolute inset-0 z-50 pointer-events-none scanlines opacity-30"></div>
      
      {/* Vignette */}
      <div className="absolute inset-0 z-40 pointer-events-none bg-[radial-gradient(circle_at_center,transparent_50%,#000000_150%)]"></div>

      {/* Background Ambience */}
      <div className="absolute inset-0 bg-[radial-gradient(circle_at_center,_var(--tw-gradient-stops))] from-cyan-900/20 via-black to-black z-0 pointer-events-none" />
      <div className="absolute inset-0 z-0 opacity-20 pointer-events-none" 
           style={{ 
             backgroundImage: 'linear-gradient(rgba(34, 211, 238, 0.1) 1px, transparent 1px), linear-gradient(90deg, rgba(34, 211, 238, 0.1) 1px, transparent 1px)',
             backgroundSize: '30px 30px' 
           }} 
      />

      {/* Main Interface Container */}
      <div className="relative z-10 flex flex-col items-center justify-center w-full max-w-5xl h-full p-4 md:p-8">
        
        {/* Header / Status */}
        <div className="absolute top-6 w-full flex justify-between items-start px-6 md:px-12">
          <div className="flex flex-col border-l-2 border-cyan-500 pl-4">
            <h1 className="text-4xl font-bold tracking-[0.2em] text-cyan-400 drop-shadow-[0_0_10px_rgba(34,211,238,0.8)]">
              A1 Brain.
            </h1>
            <span className="text-xs text-cyan-600 tracking-[0.3em] mt-1 font-bold">
              {connected ? 'WELCOME HOME,A1 Brain' : 'SYSTEM OFFLINE'}
            </span>
          </div>
          <div className="flex flex-col items-end gap-2 border-r-2 border-cyan-500 pr-4">
             <div className="flex items-center gap-3">
                <span className="text-xs text-cyan-600 tracking-wider font-bold">{connected ? 'ONLINE' : 'OFFLINE'}</span>
                <div className={`w-3 h-3 rotate-45 border border-cyan-400 ${connected ? 'bg-cyan-400 shadow-[0_0_8px_#22d3ee]' : 'bg-transparent'}`}></div>
             </div>
             <div className="flex items-center gap-3">
                 <span className="text-[10px] text-cyan-800 tracking-widest font-bold">VOICE LINK</span>
                 <div className={`w-2 h-2 rotate-45 border border-cyan-600 ${voiceCommandsListening ? 'bg-green-500 shadow-[0_0_5px_#22c55e]' : 'bg-transparent'}`}></div>
             </div>
             <span className="text-[10px] text-cyan-800 mt-1 font-mono">{new Date().toLocaleTimeString()}</span>
          </div>
        </div>

        {/* Central Visualization */}
        <div className="flex-grow flex items-center justify-center w-full relative">
           {/* Decorative circles around HUD */}
           <div className={`absolute w-[500px] h-[500px] border border-cyan-900/30 rounded-full animate-spin-slow transition-opacity duration-1000 ${connected ? 'opacity-100' : 'opacity-0'}`}></div>
           <div className={`absolute w-[450px] h-[450px] border border-cyan-800/20 rounded-full animate-spin-reverse transition-opacity duration-1000 ${connected ? 'opacity-100' : 'opacity-0'}`}></div>
           
           <HUD 
             active={connected} 
             volume={volume} 
             isSpeaking={isSpeaking} 
             command={voiceCommand}
           />
        </div>

        {/* Chat / Log Overlay */}
        {showLogs && (
          <div className="absolute top-28 bottom-36 w-full max-w-2xl bg-black/90 border border-cyan-500/30 backdrop-blur-md p-0 cut-corner shadow-[0_0_30px_rgba(0,0,0,0.8)] z-30 flex flex-col">
             <div className="bg-cyan-950/50 p-2 border-b border-cyan-800/50 flex justify-between items-center">
                <span className="text-[10px] tracking-widest text-cyan-400 font-bold px-2">COMMUNICATION LOG</span>
                <div className="flex gap-1">
                    <div className="w-2 h-2 bg-cyan-600"></div>
                    <div className="w-2 h-2 bg-cyan-800"></div>
                    <div className="w-2 h-2 bg-cyan-900"></div>
                </div>
             </div>
             <div className="flex-grow overflow-hidden relative p-4">
                <ChatLog messages={messages} />
             </div>
             <div className="p-4 border-t border-cyan-800/30 bg-black/50">
                <ChatInput onSend={handleSendMessage} />
             </div>
          </div>
        )}

        {/* Controls */}
        <div className="w-full pb-8 flex flex-col items-center gap-4 z-20">
          <ControlPanel 
            connected={connected}
            onConnect={connect}
            onDisconnect={disconnect}
            onToggleLogs={toggleLogs}
            logsVisible={showLogs}
            micSensitivity={micSensitivity}
            onSensitivityChange={setMicSensitivity}
            chatMode={chatMode}
            onChatModeChange={setChatMode}
            onGetNews={handleGetNews}
          />
        </div>

      </div>

      {/* Corner Decorations */}
      <div className="absolute top-4 left-4 w-16 h-16 border-t-2 border-l-2 border-cyan-600 rounded-tl-lg opacity-50"></div>
      <div className="absolute top-4 right-4 w-16 h-16 border-t-2 border-r-2 border-cyan-600 rounded-tr-lg opacity-50"></div>
      <div className="absolute bottom-4 left-4 w-16 h-16 border-b-2 border-l-2 border-cyan-600 rounded-bl-lg opacity-50"></div>
      <div className="absolute bottom-4 right-4 w-16 h-16 border-b-2 border-r-2 border-cyan-600 rounded-br-lg opacity-50"></div>
    </div>
  );
};

export default App;
