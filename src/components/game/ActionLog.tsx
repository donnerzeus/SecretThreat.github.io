import React, { useEffect, useRef } from 'react';
import { trLog } from '../../i18n';
import type { GameLog } from '../../types';

interface ActionLogProps {
    logs: GameLog[];
}

export const ActionLog: React.FC<ActionLogProps> = ({ logs }) => {
    const scrollRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (scrollRef.current) {
            scrollRef.current.scrollTo({
                top: scrollRef.current.scrollHeight,
                behavior: 'smooth',
            });
        }
    }, [logs]);

    return (
        <div className="st-card p-4 flex flex-col max-h-60">
            <h3 className="font-mono-code text-[11px] font-semibold text-[#9c9ea3] uppercase tracking-wider mb-2.5">
                Operasyon Günlüğü
            </h3>
            <div ref={scrollRef} className="flex-1 overflow-y-auto space-y-1.5 pr-1 text-xs">
                {logs.length === 0 && <p className="text-[#70747d] italic">Henüz bir hareket yok.</p>}
                {logs.map((log) => (
                    <div
                        key={log.id}
                        className={`px-2.5 py-2 rounded-lg border-l-2 leading-relaxed ${
                            log.type === 'info' ? 'border-[#5b9cf0] bg-[#162234]/70 text-[#d3e5ff]' : ''
                        } ${log.type === 'success' ? 'border-[#72cf96] bg-[#172a20]/80 text-[#cdf5dc]' : ''} ${
                            log.type === 'danger' ? 'border-[#ff4a1f] bg-[#2e1915]/85 text-[#ffd2c6]' : ''
                        } ${log.type === 'warning' ? 'border-[#e8bc6a] bg-[#2d2515]/80 text-[#f5dfb3]' : ''}`}
                    >
                        <span className="font-mono-code opacity-55 text-[10px] mr-2">
                            {new Date(log.createdAt).toLocaleTimeString('tr-TR', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                        {trLog(log.message)}
                    </div>
                ))}
            </div>
        </div>
    );
};
