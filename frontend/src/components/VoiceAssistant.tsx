// import React, { useState, useRef, useEffect } from 'react';
// import voiceService from '../services/voiceService';
// import { Mic, MicOff, Send, Bot, User, Sparkles, X, Volume2, VolumeX, Download, Copy } from 'lucide-react';

// interface Message {
//   id: string;
//   type: 'user' | 'assistant';
//   content: string;
//   timestamp: Date;
//   results?: { headers: string[]; rows: any[][] };
//   isLoading?: boolean;
// }

// export const VoiceAssistant: React.FC = () => {
//   const [isOpen, setIsOpen] = useState(false);
//   const [isRecording, setIsRecording] = useState(false);
//   const [isProcessing, setIsProcessing] = useState(false);
//   const [messages, setMessages] = useState<Message[]>([
//     {
//       id: 'welcome',
//       type: 'assistant',
//       content: "Hi boss! I'm your AI data assistant 👋\n\nJust speak or type — ask about projects, sales, tasks, customers...\n\nTry: 'Show overdue projects' or 'Top 5 deals this month'",
//       timestamp: new Date(),
//     },
//   ]);
//   const [textInput, setTextInput] = useState('');
//   const [serviceReady, setServiceReady] = useState(false);
//   const [isSoundOn, setIsSoundOn] = useState(true);
//   const [isExpanded, setIsExpanded] = useState(false);
//   const messagesEndRef = useRef<HTMLDivElement>(null);
//   const textareaRef = useRef<HTMLTextAreaElement>(null);
//   const audioRef = useRef<HTMLAudioElement>(null);

//   const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
//   useEffect(() => scrollToBottom(), [messages]);

//   // Auto-resize textarea
//   useEffect(() => {
//     const ta = textareaRef.current;
//     if (ta) {
//       ta.style.height = 'auto';
//       ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
//     }
//   }, [textInput]);

//   // Health check
//   useEffect(() => {
//     voiceService.healthCheck().then(setServiceReady);
//   }, []);

//   const addMessage = (type: 'user' | 'assistant', content: string, data?: Partial<Message>) => {
//     setMessages(prev => [...prev, {
//       id: Date.now().toString(),
//       type,
//       content,
//       timestamp: new Date(),
//       ...data,
//     }]);
//   };

//   const startRecording = () => {
//     setIsRecording(true);
//     voiceService.startRecording().catch(() => {
//       addMessage('assistant', 'Microphone access denied. Please allow microphone permissions.');
//       setIsRecording(false);
//     });
//   };

//   const stopRecording = async () => {
//     if (!isRecording) return;
//     setIsRecording(false);
//     setIsProcessing(true);

//     try {
//       const blob = await voiceService.stopRecording();
//       if (!blob || blob.size < 1500) {
//         addMessage('assistant', "I didn't hear anything. Try speaking louder or longer! 🎙️");
//         setIsProcessing(false);
//         return;
//       }

//       addMessage('assistant', '🎤 Listening and thinking...', { isLoading: true });
//       const result = await voiceService.processVoiceQuery(blob, textInput || undefined);

//       setMessages(prev => prev.filter(m => !m.isLoading));
//       setTextInput('');

//       if (result.error) {
//         addMessage('assistant', `Sorry boss, ${result.error}`);
//       } else {
//         if (result.transcription) addMessage('user', result.transcription);
//         addMessage('assistant', result.summary_short || 'Here are your results:', {
//           results: result.table ? { headers: result.table.headers, rows: result.table.rows } : undefined,
//         });
//       }
//     } catch {
//       addMessage('assistant', 'Connection lost. Is the backend running?');
//     } finally {
//       setIsProcessing(false);
//     }
//   };

//   const handleTextSubmit = async (e: React.FormEvent) => {
//     e.preventDefault();
//     if (!textInput.trim() || isProcessing) return;

//     const question = textInput.trim();
//     addMessage('user', question);
//     setTextInput('');
//     setIsProcessing(true);

//     try {
//       const result = await voiceService.executeTextQuery(question);
//       if (result.error) {
//         addMessage('assistant', `Error: ${result.error}`);
//       } else {
//         addMessage('assistant', result.summary_short || 'Done!', {
//           results: result.table ? { headers: result.table.headers, rows: result.table.rows } : undefined,
//         });
//       }
//     } catch {
//       addMessage('assistant', 'Cannot reach server.');
//     } finally {
//       setIsProcessing(false);
//     }
//   };

//   const exportData = (message: Message) => {
//     if (!message.results) return;
//     const csv = [
//       message.results.headers.join(','),
//       ...message.results.rows.map(row => row.map(cell => `"${cell}"`).join(','))
//     ].join('\n');
//     const blob = new Blob([csv], { type: 'text/csv' });
//     const url = URL.createObjectURL(blob);
//     const a = document.createElement('a');
//     a.href = url;
//     a.download = `data-${new Date().toISOString().slice(0, 10)}.csv`;
//     a.click();
//     URL.revokeObjectURL(url);
//   };

//   return (
//     <>
//       <audio ref={audioRef} src="/notification-sound.mp3" preload="auto" />

//       {/* Floating Button */}
//       <button
//         onClick={() => setIsOpen(!isOpen)}
//         className={`fixed bottom-6 right-6 z-50 w-16 h-16 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 ${isRecording
//           ? 'bg-red-500 animate-pulse ring-4 ring-red-300 scale-110'
//           : 'bg-gradient-to-br from-violet-600 to-indigo-600 hover:scale-110'
//           } text-white group`}
//       >
//         {isRecording ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
//         <Sparkles className="absolute -top-1 -right-1 w-6 h-6 text-yellow-400 animate-pulse" />
//         <div className="absolute bottom-full mb-2 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
//           {isOpen ? 'Close assistant' : 'Open assistant'}
//         </div>
//       </button>

//       {/* Chat Window */}
//       <div className={`fixed bottom-24 right-6 z-50 bg-white rounded-3xl shadow-2xl border border-gray-200 flex flex-col transition-all duration-300 ${isOpen ? 'translate-y-0 opacity-100 scale-100' : 'translate-y-12 opacity-0 scale-95 pointer-events-none'
//         } ${isExpanded ? 'w-[850px] h-[82vh]' : 'w-96 h-[620px]'} max-w-[95vw]`}>

//         {/* Header */}
//         <div className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white p-5 rounded-t-3xl flex justify-between items-center">
//           <div className="flex items-center gap-3">
//             <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
//               <Bot className="w-6 h-6" />
//             </div>
//             <div>
//               <h3 className="font-bold text-lg">Data Assistant</h3>
//               <p className="text-xs opacity-90 flex items-center gap-1">
//                 <span className={`w-2 h-2 rounded-full ${serviceReady ? 'bg-green-400' : 'bg-yellow-400'}`}></span>
//                 {serviceReady ? 'Ready' : 'Starting...'}
//               </p>
//             </div>
//           </div>
//           <div className="flex items-center gap-2">
//             <button onClick={() => setIsSoundOn(!isSoundOn)} className="hover:bg-white/20 rounded-full p-2">
//               {isSoundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
//             </button>
//             <button onClick={() => setIsExpanded(!isExpanded)} className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1 rounded-full">
//               {isExpanded ? 'Compact' : 'Expand'}
//             </button>
//             <button onClick={() => setIsOpen(false)} className="hover:bg-white/20 rounded-full p-2">
//               <X className="w-5 h-5" />
//             </button>
//           </div>
//         </div>

//         {/* Messages */}
//         <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gradient-to-b from-gray-50 to-gray-100">
//           {messages.map(msg => (
//             <div key={msg.id} className={`flex items-start gap-3 ${msg.type === 'user' ? 'flex-row-reverse' : ''}`}>
//               {msg.type === 'assistant' && (
//                 <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-sm">
//                   <Bot className="w-5 h-5 text-white" />
//                 </div>
//               )}

//               <div className={`relative max-w-[82%] px-4 py-3 rounded-2xl shadow-sm ${msg.type === 'user'
//                 ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white'
//                 : 'bg-white border border-gray-200'
//                 }`}>
//                 <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.content}</p>
//                 <div className={`text-xs mt-2 ${msg.type === 'user' ? 'text-violet-200' : 'text-gray-500'}`}>
//                   {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
//                 </div>

//                 {/* Copy Button */}
//                 {msg.type === 'assistant' && (
//                   <button
//                     onClick={() => navigator.clipboard.writeText(msg.content)}
//                     className="absolute -right-10 top-2 p-1 bg-white border border-gray-300 rounded hover:bg-gray-50 opacity-0 group-hover:opacity-100 transition-opacity"
//                   >
//                     <Copy className="w-3 h-3 text-gray-600" />
//                   </button>
//                 )}

//                 {/* TABLE RENDERING */}
//                 {msg.results && msg.results.rows.length > 0 && (
//                   <div className="mt-4 -mx-4 overflow-x-auto">
//                     <div className="flex justify-between items-center px-4 py-2 bg-gray-50 border-y text-xs font-medium">
//                       <span>{msg.results.rows.length} rows</span>
//                       <button onClick={() => exportData(msg)} className="flex items-center gap-1 text-violet-600 hover:text-violet-700">
//                         <Download className="w-3 h-3" /> Export CSV
//                       </button>
//                     </div>
//                     <table className="w-full text-xs border-collapse">
//                       <thead className="bg-gray-100">
//                         <tr>
//                           {msg.results.headers.map(h => (
//                             <th key={h} className="px-3 py-2 text-left font-medium text-gray-700 border-b border-gray-300">
//                               {h}
//                             </th>
//                           ))}
//                         </tr>
//                       </thead>
//                       <tbody>
//                         {msg.results.rows.slice(0, isExpanded ? 50 : 10).map((row, i) => (
//                           <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
//                             {row.map((cell, j) => (
//                               <td key={j} className="px-3 py-2 border-b border-gray-200 truncate max-w-[200px]" title={String(cell)}>
//                                 {String(cell)}
//                               </td>
//                             ))}
//                           </tr>
//                         ))}
//                       </tbody>
//                     </table>
//                     {msg.results.rows.length > (isExpanded ? 50 : 10) && (
//                       <div className="px-4 py-2 bg-gray-50 text-center text-xs text-gray-500 border-t">
//                         Showing {isExpanded ? 50 : 10} of {msg.results.rows.length} rows
//                       </div>
//                     )}
//                   </div>
//                 )}
//               </div>

//               {msg.type === 'user' && (
//                 <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gray-400 to-gray-600 flex items-center justify-center shadow-sm">
//                   <User className="w-5 h-5 text-white" />
//                 </div>
//               )}
//             </div>
//           ))}

//           {isProcessing && (
//             <div className="flex justify-center py-4">
//               <div className="flex items-center gap-2 text-gray-600">
//                 <div className="flex gap-1">
//                   <div className="w-2 h-2 bg-violet-600 rounded-full animate-bounce"></div>
//                   <div className="w-2 h-2 bg-violet-600 rounded-full animate-bounce delay-100"></div>
//                   <div className="w-2 h-2 bg-violet-600 rounded-full animate-bounce delay-200"></div>
//                 </div>
//                 <span className="text-sm">Thinking...</span>
//               </div>
//             </div>
//           )}

//           <div ref={messagesEndRef} />
//         </div>

//         {/* Input */}
//         {/* Input Area - PERFECTLY ALIGNED MIC */}
//         <form onSubmit={handleTextSubmit} className="p-4 bg-white border-t border-gray-200">
//           <div className="flex gap-3 items-center">
//             {/* Text Input */}
//             <div className="flex-1 relative">
//               <textarea
//                 ref={textareaRef}
//                 value={textInput}
//                 onChange={e => setTextInput(e.target.value)}
//                 placeholder={isRecording ? "Recording... release to send" : "Ask about your data..."}
//                 className="w-full px-5 py-3.5 pr-14 bg-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none text-sm placeholder-gray-500 transition-all"
//                 rows={1}
//                 disabled={isProcessing || isRecording}
//                 onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleTextSubmit(e)}
//               />

//               {/* MIC BUTTON - PERFECTLY CENTERED */}
//               <button
//                 type="button"
//                 onMouseDown={startRecording}
//                 onMouseUp={stopRecording}
//                 onTouchStart={startRecording}
//                 onTouchEnd={stopRecording}
//                 className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 shadow-md
//           ${isRecording
//                     ? 'bg-red-500 text-white animate-pulse ring-4 ring-red-300'
//                     : 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white hover:shadow-lg hover:scale-105'
//                   }`}
//                 aria-label={isRecording ? "Stop recording" : "Start recording"}
//               >
//                 {isRecording ? (
//                   <MicOff className="w-5 h-5" />
//                 ) : (
//                   <Mic className="w-5 h-5" />
//                 )}
//               </button>
//             </div>

//             {/* Send Button */}
//             <button
//               type="submit"
//               disabled={!textInput.trim() || isProcessing || isRecording}
//               className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 shadow-md
//         ${textInput.trim() && !isRecording && !isProcessing
//                   ? 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white hover:scale-105 hover:shadow-lg'
//                   : 'bg-gray-200 text-gray-400 cursor-not-allowed'
//                 }`}
//             >
//               <Send className="w-5 h-5" />
//             </button>
//           </div>

//           {/* Hint Text */}
//           <p className="text-xs text-center text-gray-500 mt-3 flex items-center justify-center gap-2">
//             {isRecording ? (
//               <>
//                 <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
//                 Recording — release mic to send
//               </>
//             ) : (
//               <>
//                 <span className="w-2 h-2 bg-green-500 rounded-full"></span>
//                 Hold mic to speak • Enter to send
//               </>
//             )}
//           </p>
//         </form>
//       </div>
//     </>
//   );
// };

// export default VoiceAssistant;





import React, { useState, useRef, useEffect } from 'react';
import voiceService from '../services/voiceService';
import { Mic, MicOff, Send, Bot, User, Sparkles, X, Volume2, VolumeX, Download, Copy } from 'lucide-react';

interface Message {
  id: string;
  type: 'user' | 'assistant';
  content: string;
  timestamp: Date;
  results?: { headers: string[]; rows: any[][] };
  isLoading?: boolean;
}

export const VoiceAssistant: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [messages, setMessages] = useState<Message[]>([
    {
      id: 'welcome',
      type: 'assistant',
      content: "Hi boss! I'm your AI data assistant 👋\n\nJust speak or type — ask about projects, sales, tasks, customers...\n\nTry: **Show overdue projects** or **Top 5 deals this month**",
      timestamp: new Date(),
    },
  ]);
  const [textInput, setTextInput] = useState('');
  const [serviceReady, setServiceReady] = useState(false);
  const [isSoundOn, setIsSoundOn] = useState(true);
  const [isExpanded, setIsExpanded] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const audioRef = useRef<HTMLAudioElement>(null);

  const scrollToBottom = () => messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  useEffect(() => scrollToBottom(), [messages]);

  // Auto-resize textarea
  useEffect(() => {
    const ta = textareaRef.current;
    if (ta) {
      ta.style.height = 'auto';
      ta.style.height = `${Math.min(ta.scrollHeight, 120)}px`;
    }
  }, [textInput]);

  // Health check
  useEffect(() => {
    voiceService.healthCheck().then(setServiceReady);
  }, []);

  const addMessage = (type: 'user' | 'assistant', content: string, data?: Partial<Message>) => {
    setMessages(prev => [...prev, {
      id: Date.now().toString(),
      type,
      content,
      timestamp: new Date(),
      ...data,
    }]);
  };

  const startRecording = () => {
    setIsRecording(true);
    voiceService.startRecording().catch(() => {
      addMessage('assistant', 'Microphone access denied. Please allow microphone permissions.');
      setIsRecording(false);
    });
  };

  const stopRecording = async () => {
    if (!isRecording) return;
    setIsRecording(false);
    setIsProcessing(true);
    try {
      const blob = await voiceService.stopRecording();
      if (!blob || blob.size < 1500) {
        addMessage('assistant', "I didn't hear anything. Try speaking louder or longer! 🎙️");
        setIsProcessing(false);
        return;
      }
      addMessage('assistant', '🎤 Listening and thinking...', { isLoading: true });
      const result = await voiceService.processVoiceQuery(blob, textInput || undefined);
      setMessages(prev => prev.filter(m => !m.isLoading));
      setTextInput('');
      if (result.error) {
        addMessage('assistant', `Sorry boss, ${result.error}`);
      } else {
        if (result.transcription) addMessage('user', result.transcription);
        addMessage('assistant', result.summary_short || 'Here are your results:', {
          results: result.table ? { headers: result.table.headers, rows: result.table.rows } : undefined,
        });
      }
    } catch {
      addMessage('assistant', 'Connection lost. Is the backend running?');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleTextSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!textInput.trim() || isProcessing) return;
    const question = textInput.trim();
    addMessage('user', question);
    setTextInput('');
    setIsProcessing(true);
    try {
      const result = await voiceService.executeTextQuery(question);
      if (result.error) {
        addMessage('assistant', `Error: ${result.error}`);
      } else {
        addMessage('assistant', result.summary_short || 'Done!', {
          results: result.table ? { headers: result.table.headers, rows: result.table.rows } : undefined,
        });
      }
    } catch {
      addMessage('assistant', 'Cannot reach server.');
    } finally {
      setIsProcessing(false);
    }
  };

  const exportData = (message: Message) => {
    if (!message.results) return;
    const csv = [
      message.results.headers.join(','),
      ...message.results.rows.map(row => Object.values(row).map(cell => `"${cell}"`).join(','))
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `data-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // MARKDOWN TO HTML CONVERTER (supports **bold**, *italic*, and newlines)
  const renderContent = (text: string) => {
    const html = text
      .replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-indigo-600">$1</strong>')
      .replace(/\*(.*?)\*/g, '<em class="italic text-indigo-500">$1</em>')
      .replace(/\n/g, '<br/>');

    return <div dangerouslySetInnerHTML={{ __html: html }} />;
  };

  return (
    <>
      <audio ref={audioRef} src="/notification-sound.mp3" preload="auto" />

      {/* Floating Button */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className={`fixed bottom-6 right-6 z-50 w-16 h-16 rounded-full shadow-2xl flex items-center justify-center transition-all duration-300 ${isRecording
            ? 'bg-red-500 animate-pulse ring-4 ring-red-300 scale-110'
            : 'bg-gradient-to-br from-violet-600 to-indigo-600 hover:scale-110'
          } text-white group`}
      >
        {isRecording ? <MicOff className="w-8 h-8" /> : <Mic className="w-8 h-8" />}
        <Sparkles className="absolute -top-1 -right-1 w-6 h-6 text-yellow-400 animate-pulse" />
        <div className="absolute bottom-full mb-2 px-3 py-2 bg-gray-900 text-white text-sm rounded-lg opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap">
          {isOpen ? 'Close assistant' : 'Open assistant'}
        </div>
      </button>

      {/* Chat Window */}
      <div className={`fixed bottom-24 right-6 z-50 bg-white rounded-3xl shadow-2xl border border-gray-200 flex flex-col transition-all duration-300 ${isOpen ? 'translate-y-0 opacity-100 scale-100' : 'translate-y-12 opacity-0 scale-95 pointer-events-none'
        } ${isExpanded ? 'w-[850px] h-[82vh]' : 'w-96 h-[620px]'} max-w-[95vw]`}>

        {/* Header */}
        <div className="bg-gradient-to-r from-violet-600 to-indigo-600 text-white p-5 rounded-t-3xl flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-white/20 flex items-center justify-center backdrop-blur-sm">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg">Data Assistant</h3>
              <p className="text-xs opacity-90 flex items-center gap-1">
                <span className={`w-2 h-2 rounded-full ${serviceReady ? 'bg-green-400' : 'bg-yellow-400'}`}></span>
                {serviceReady ? 'Ready' : 'Starting...'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => setIsSoundOn(!isSoundOn)} className="hover:bg-white/20 rounded-full p-2">
              {isSoundOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
            </button>
            <button onClick={() => setIsExpanded(!isExpanded)} className="text-xs bg-white/20 hover:bg-white/30 px-3 py-1 rounded-full">
              {isExpanded ? 'Compact' : 'Expand'}
            </button>
            <button onClick={() => setIsOpen(false)} className="hover:bg-white/20 rounded-full p-2">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Messages */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-gradient-to-b from-gray-50 to-gray-100">
          {messages.map(msg => (
            <div key={msg.id} className={`flex items-start gap-3 ${msg.type === 'user' ? 'flex-row-reverse' : ''}`}>
              {msg.type === 'assistant' && (
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center shadow-sm">
                  <Bot className="w-5 h-5 text-white" />
                </div>
              )}

              <div className={`relative max-w-[82%] px-4 py-3 rounded-2xl shadow-sm group ${msg.type === 'user'
                  ? 'bg-gradient-to-r from-violet-600 to-indigo-600 text-white'
                  : 'bg-white border border-gray-200'
                }`}>

                {/* Summary with real bold & line breaks */}
                <div className="text-sm leading-relaxed">
                  {renderContent(msg.content)}
                </div>

                <div className={`text-xs mt-2 ${msg.type === 'user' ? 'text-violet-200' : 'text-gray-500'}`}>
                  {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                </div>

                {/* Copy Button */}
                {msg.type === 'assistant' && (
                  <button
                    onClick={() => navigator.clipboard.writeText(msg.content)}
                    className="absolute -right-10 top-2 p-1 bg-white border border-gray-300 rounded hover:bg-gray-50 opacity-0 group-hover:opacity-100 transition-opacity"
                  >
                    <Copy className="w-3 h-3 text-gray-600" />
                  </button>
                )}

                {/* TABLE RENDERING */}
                {msg.results && msg.results.rows.length > 0 && (
                  <div className="mt-4 -mx-4 overflow-x-auto">
                    <div className="flex justify-between items-center px-4 py-2 bg-gray-50 border-y text-xs font-medium text-gray-700">
                      <span>{msg.results.rows.length} rows</span>
                      <button onClick={() => exportData(msg)} className="flex items-center gap-1 text-violet-600 hover:text-violet-700">
                        <Download className="w-3 h-3" /> Export CSV
                      </button>
                    </div>
                    <table className="w-full text-xs border-collapse">
                      <thead className="bg-gray-100">
                        <tr>
                          {msg.results.headers.map(h => (
                            <th key={h} className="px-3 py-2 text-left font-medium text-gray-700 border-b border-gray-300">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {msg.results.rows.slice(0, isExpanded ? 50 : 10).map((row, i) => (
                          <tr key={i} className={i % 2 === 0 ? 'bg-white' : 'bg-gray-50'}>
                            {Object.values(row).map((cell, j) => (
                              <td key={j} className="px-3 py-2 border-b border-gray-200 truncate max-w-[200px]" title={String(cell)}>
                                {String(cell)}
                              </td>
                            ))}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                    {msg.results.rows.length > (isExpanded ? 50 : 10) && (
                      <div className="px-4 py-2 bg-gray-50 text-center text-xs text-gray-500 border-t">
                        Showing {isExpanded ? 50 : 10} of {msg.results.rows.length} rows
                      </div>
                    )}
                  </div>
                )}

                {/* No data but query succeeded */}
                {msg.type === 'assistant' && msg.results && msg.results.rows.length === 0 && (
                  <div className="mt-3 p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-800">
                    Query completed — no matching data found.
                  </div>
                )}
              </div>

              {msg.type === 'user' && (
                <div className="w-9 h-9 rounded-full bg-gradient-to-br from-gray-400 to-gray-600 flex items-center justify-center shadow-sm">
                  <User className="w-5 h-5 text-white" />
                </div>
              )}
            </div>
          ))}

          {isProcessing && (
            <div className="flex justify-center py-4">
              <div className="flex items-center gap-2 text-gray-600">
                <div className="flex gap-1">
                  <div className="w-2 h-2 bg-violet-600 rounded-full animate-bounce"></div>
                  <div className="w-2 h-2 bg-violet-600 rounded-full animate-bounce delay-100"></div>
                  <div className="w-2 h-2 bg-violet-600 rounded-full animate-bounce delay-200"></div>
                </div>
                <span className="text-sm">Thinking...</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Input Area */}
        <form onSubmit={handleTextSubmit} className="p-4 bg-white border-t border-gray-200">
          <div className="flex gap-3 items-center">
            <div className="flex-1 relative">
              <textarea
                ref={textareaRef}
                value={textInput}
                onChange={e => setTextInput(e.target.value)}
                placeholder={isRecording ? "Recording... release to send" : "Ask about your data..."}
                className="w-full px-5 py-3.5 pr-14 bg-gray-100 rounded-full focus:outline-none focus:ring-2 focus:ring-violet-500 resize-none text-sm placeholder-gray-500 transition-all"
                rows={1}
                disabled={isProcessing || isRecording}
                onKeyDown={e => e.key === 'Enter' && !e.shiftKey && handleTextSubmit(e)}
              />
              <button
                type="button"
                onMouseDown={startRecording}
                onMouseUp={stopRecording}
                onTouchStart={startRecording}
                onTouchEnd={stopRecording}
                className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-200 shadow-md ${isRecording
                    ? 'bg-red-500 text-white animate-pulse ring-4 ring-red-300'
                    : 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white hover:shadow-lg hover:scale-105'
                  }`}
              >
                {isRecording ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
              </button>
            </div>
            <button
              type="submit"
              disabled={!textInput.trim() || isProcessing || isRecording}
              className={`w-12 h-12 rounded-full flex items-center justify-center transition-all duration-200 shadow-md ${textInput.trim() && !isRecording && !isProcessing
                  ? 'bg-gradient-to-br from-violet-600 to-indigo-600 text-white hover:scale-105 hover:shadow-lg'
                  : 'bg-gray-200 text-gray-400 cursor-not-allowed'
                }`}
            >
              <Send className="w-5 h-5" />
            </button>
          </div>
          <p className="text-xs text-center text-gray-500 mt-3 flex items-center justify-center gap-2">
            {isRecording ? (
              <>
                <span className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></span>
                Recording — release mic to send
              </>
            ) : (
              <>
                <span className="w-2 h-2 bg-green-500 rounded-full"></span>
                Hold mic to speak • Enter to send
              </>
            )}
          </p>
        </form>
      </div>
    </>
  );
};

export default VoiceAssistant;