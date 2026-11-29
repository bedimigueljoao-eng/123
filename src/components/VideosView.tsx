import React, { useMemo, useState } from 'react';
import { Check, ExternalLink, Play, Search, X } from 'lucide-react';
import type { SkillPlan, YouTubeVideo } from '../types/study.ts';

interface VideosViewProps {
  plan: SkillPlan;
  onToggleWatched: (videoId: string) => void;
}

export const VideosView: React.FC<VideosViewProps> = ({ plan, onToggleWatched }) => {
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'watched'>('all');
  const [moduleFilter, setModuleFilter] = useState<number | 'all'>('all');
  const [activePlayerVideo, setActivePlayerVideo] = useState<YouTubeVideo | null>(null);

  const filteredVideos = useMemo(() => {
    return plan.videos.filter((video) => {
      if (statusFilter === 'pending' && video.watched) return false;
      if (statusFilter === 'watched' && !video.watched) return false;
      if (moduleFilter !== 'all' && video.moduleIndex !== moduleFilter) return false;
      return true;
    });
  }, [plan.videos, statusFilter, moduleFilter]);

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:py-10 space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs font-medium text-[#1D4ED8] mb-1.5">
            Curadoria de Aulas no YouTube
          </p>
          <h1 className="font-serif text-3xl font-semibold text-[#0B1120]">
            Vídeos para {plan.skillName}
          </h1>
          <p className="mt-2 text-sm text-slate-600">
            Aulas, palestras e tutoriais selecionados para construir domínio real em cada módulo.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                { id: 'all', label: 'Todos' },
                { id: 'pending', label: 'Pendentes' },
                { id: 'watched', label: 'Assistidos' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === tab.id
                    ? 'bg-white text-[#0B1120] shadow-xs'
                    : 'text-slate-600 hover:text-[#0B1120]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <select
            aria-label="Filtrar por módulo"
            value={moduleFilter}
            onChange={(e) =>
              setModuleFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))
            }
            className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-[#0B1120]"
          >
            <option value="all">Todos os módulos</option>
            {plan.modules.map((m) => (
              <option key={m.index} value={m.index}>
                Módulo {String(m.index + 1).padStart(2, '0')}: {m.title}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Embedded Player Modal if watching inside the app */}
      {activePlayerVideo && activePlayerVideo.videoId && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-4">
            <div className="min-w-0">
              <div className="text-xs text-slate-500">
                {activePlayerVideo.channel} · {activePlayerVideo.durationMinutes} min
              </div>
              <div className="text-sm font-semibold text-[#0B1120] truncate">
                {activePlayerVideo.title}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onToggleWatched(activePlayerVideo.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer ${
                  activePlayerVideo.watched
                    ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                }`}
              >
                {activePlayerVideo.watched ? 'Assistido' : 'Marcar como assistido'}
              </button>
              <button
                type="button"
                onClick={() => setActivePlayerVideo(null)}
                aria-label="Fechar reprodutor"
                className="p-1.5 rounded-lg text-slate-500 hover:text-[#0B1120] hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>
          <div className="aspect-video w-full bg-black">
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${activePlayerVideo.videoId}?rel=0`}
              title={activePlayerVideo.title}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              className="w-full h-full border-0"
            />
          </div>
        </div>
      )}

      {/* Video List */}
      {filteredVideos.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-2">
          <p className="text-sm font-medium text-[#0B1120]">
            Nenhum vídeo encontrado com este filtro.
          </p>
          <p className="text-xs text-slate-500">
            Ajuste os filtros acima para visualizar todas as aulas recomendadas.
          </p>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">
          {filteredVideos.map((video) => {
            const mod = plan.modules[video.moduleIndex];
            return (
              <div
                key={video.id}
                className="p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
              >
                <div className="space-y-2 max-w-3xl">
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-medium text-[#1D4ED8] tabular-nums">
                      Módulo {String(video.moduleIndex + 1).padStart(2, '0')}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{video.channel}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums">{video.durationMinutes} min</span>
                    {mod && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="truncate max-w-[260px]">{mod.title}</span>
                      </>
                    )}
                    {video.watched && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-emerald-700 font-medium inline-flex items-center gap-1">
                          <Check className="w-3.5 h-3.5" />
                          <span>Assistido</span>
                        </span>
                      </>
                    )}
                  </div>

                  <h2 className="text-base sm:text-lg font-semibold text-[#0B1120]">
                    {video.title}
                  </h2>

                  <p className="text-sm text-slate-600 leading-relaxed">{video.whyWatch}</p>

                  {video.keyTakeaways.length > 0 && (
                    <p className="text-xs text-slate-500">
                      Pontos-chave: {video.keyTakeaways.join(' · ')}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  {video.videoId ? (
                    <>
                      <button
                        type="button"
                        onClick={() => setActivePlayerVideo(video)}
                        className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#1D4ED8] text-white hover:bg-[#1E40AF] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5" />
                        <span>Assistir Aqui</span>
                      </button>
                      <a
                        href={video.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-2 text-xs font-medium rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap"
                      >
                        <span>YouTube</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </>
                  ) : (
                    <a
                      href={video.searchUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3.5 py-2 text-xs font-semibold rounded-lg bg-[#0B1120] text-white hover:bg-slate-800 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Search className="w-3.5 h-3.5" />
                      <span>Abrir Busca no YouTube</span>
                    </a>
                  )}

                  <button
                    type="button"
                    onClick={() => onToggleWatched(video.id)}
                    aria-pressed={video.watched}
                    className={`px-3 py-2 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                      video.watched
                        ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                    }`}
                  >
                    {video.watched ? 'Concluído' : 'Marcar Assistido'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Grounding Sources */}
      {plan.groundingSources.length > 0 && (
        <section className="pt-4 border-t border-slate-200">
          <h3 className="text-xs font-semibold text-slate-500 mb-3">
            Fontes consultadas na pesquisa
          </h3>
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {plan.groundingSources.map((src, i) => (
              <a
                key={i}
                href={src.uri}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs text-slate-600 hover:text-[#1D4ED8] underline underline-offset-2 inline-flex items-center gap-1"
              >
                <span className="truncate max-w-[260px]">{src.title}</span>
                <ExternalLink className="w-3 h-3 shrink-0" />
              </a>
            ))}
          </div>
        </section>
      )}
    </div>
  );
};
