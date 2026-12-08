import { useState, useEffect, Fragment } from 'react';
import Marquee from './Marquee';
import NumField from './NumField';
import ConfirmDialog from './ConfirmDialog';
import { ChevronDown, ChevronRight, Volume2, VolumeX, MoreVertical, GripVertical, Plus } from 'lucide-react';
import { getAllInstruments } from '../utils/audio';
import { TRACK_GROUP_COLOURS } from '../utils/trackGroups';
import { TrackControls, TrackMenu } from './TrackParts';

// "File cabinet" track list (inspired by Ableton): a stack of minimal cards. Collapsed, a card is just a title and a
// speaker; open, it also has a volume slider. Everything else lives in the right-click menu. Colours are picked
// automatically (and can be changed); a group is a bigger card holding its tracks.
export const trackColour = (track, index, group) => track.colour || (group && group.colour) || TRACK_GROUP_COLOURS[index % TRACK_GROUP_COLOURS.length];

export default function TrackCabinet({
  tracks, activeTrackId,
  onToggleMute, onToggleSolo, onSetVolume,
  onAddTrack, onDeleteTrack, onDuplicateTrack, onReorderTracks, onRenameTrack,
  onToggleVisible, onSetBgOpacity, onSetTrackScheme, onSetTrackSetup,
  trackGroups = [], selectedTrackIds = new Set(), onSelectTrack, onGroupTracks, onUngroupTracks, onRemoveTrackGroup,
  onToggleTrackGroup, onRenameTrackGroup, onSetTrackGroupColour, onTrackGroupFlag, onTrackGroupSet,
  onTranscribe, onLearn, onToggleHeat, heatTracks = {}, onTogglePhantomShow, onTogglePhantomEdit,
  onLoadAudio, missingAudioIds, onRemoveAudio, onSetAudioOptions, onNudgeBpm, onDetectTempo, bpm, onAutoSync, onClearSyncPoints,
  sessionSchemes = {},
}) {
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [dragIndex, setDragIndex] = useState(null);
  const [dragOverIndex, setDragOverIndex] = useState(null);
  const [ctxMenu, setCtxMenu] = useState(null);
  const [optionsOpen, setOptionsOpen] = useState(() => new Set());

  const patch = (id, p) => onSetAudioOptions && onSetAudioOptions(id, p);
  const clickMode = (e) => (e.ctrlKey || e.metaKey ? 'toggle' : e.shiftKey ? 'range' : 'single');
  const groupById = (id) => trackGroups.find(g => g.id === id) || null;
  const askDelete = (t) => {
    if (selectedTrackIds.size > 1 && selectedTrackIds.has(t.id)) {
      const sel = tracks.filter(x => selectedTrackIds.has(x.id));
      const withData = sel.some(x => (x.notes && x.notes.length > 0) || x.audioFileName);
      if (withData) setConfirmDelete({ id: t.id, name: t.name, message: `Delete ${sel.length} selected tracks?` });
      else onDeleteTrack(t.id);
      return;
    }
    if ((t.notes && t.notes.length > 0) || t.audioFileName) setConfirmDelete(t); else onDeleteTrack(t.id);
  };
  const startRename = (t) => { setEditingId(t.id); setEditName(t.name); };
  const commitRename = () => { if (editingId && editName.trim()) onRenameTrack(editingId, editName.trim()); setEditingId(null); };
  const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || '');
  const openTrackMenu = (e, track) => {
    e.preventDefault(); e.stopPropagation();
    // On a Mac, Ctrl+click is a right-click: here it multi-selects instead (like Cmd+click)
    if (isMac && e.ctrlKey && e.button === 0) { onSelectTrack(track.id, 'toggle'); return; }
    setCtxMenu({ kind: 'track', id: track.id, x: e.clientX, y: e.clientY });
  };
  const openGroupMenu = (e, gid) => { e.preventDefault(); e.stopPropagation(); setCtxMenu({ kind: 'group', id: gid, x: e.clientX, y: e.clientY }); };
  const menuFromButton = (e, kind, id) => {
    e.stopPropagation();
    const b = e.currentTarget.getBoundingClientRect();
    if (kind === 'track') {
      const t = tracks.find(x => x.id === id);
      if (t && !selectedTrackIds.has(id)) onSelectTrack(id, 'single');
    }
    setCtxMenu({ kind, id, x: b.left, y: b.bottom + 2 });
  };
  // Ask the layout to size the Tracks window to the cards (it grows and shrinks as cards open and close).
  const sig = tracks.map(t => `${t.id}${t.collapsed ? 'c' : 'o'}${t.groupId || ''}${optionsOpen.has(t.id) ? 'x' : ''}`).join('|') + trackGroups.map(g => (g.collapsed ? 'C' : 'O')).join('');
  useEffect(() => {
    const t = setTimeout(() => window.dispatchEvent(new Event('guitar-roll-fit-tracks')), 30);
    return () => clearTimeout(t);
  }, [sig]);
  const anySolo = tracks.some(t => t.solo);
  const allInst = getAllInstruments();

  const speaker = (audible, title, onClick) => (
    <button className={`cab-speaker ${audible ? 'on' : 'off'}`} title={title} onClick={(e) => { e.stopPropagation(); onClick(); }}>
      {audible ? <Volume2 size={15} /> : <VolumeX size={15} />}
    </button>
  );

  const renderTrack = (track, index, grp) => {
    const isActive = track.id === activeTrackId;
    const silencedBySolo = !track.muted && !track.solo && anySolo;
    const audible = !track.muted && !silencedBySolo;
    const open = !track.collapsed;
    const sel = selectedTrackIds.has(track.id) && selectedTrackIds.size > 1;
    return (
      <div
        key={track.id}
        className={`cab-card cab-track${isActive ? ' active' : ''}${sel ? ' selected' : ''}${track.muted ? ' muted' : ''}${dragOverIndex === index ? ' drag-over' : ''}${open ? ' open' : ''}`}
        style={{ '--cab-c': trackColour(track, index, grp) }}
        onClick={(e) => onSelectTrack(track.id, clickMode(e))}
        onContextMenu={(e) => openTrackMenu(e, track)}
        onDragOver={(e) => { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDragOverIndex(index); }}
        onDragLeave={() => setDragOverIndex(null)}
        onDrop={(e) => { e.preventDefault(); if (dragIndex !== null && dragIndex !== index) onReorderTracks(dragIndex, index); setDragIndex(null); setDragOverIndex(null); }}
        onDragEnd={() => { setDragIndex(null); setDragOverIndex(null); }}
      >
        <div className="cab-row">
          <span
            className="cab-grip" draggable title="Drag to reorder this track" onClick={(e) => e.stopPropagation()}
            onDragStart={(e) => { setDragIndex(index); e.dataTransfer.effectAllowed = 'move'; const c = e.currentTarget.closest('.cab-card'); if (c) e.dataTransfer.setDragImage(c, 12, 12); }}
          ><GripVertical size={14} /></span>
          <button className="cab-caret" title={open ? 'Collapse' : 'Expand'} onClick={(e) => { e.stopPropagation(); patch(track.id, { collapsed: open }); }}>
            {open ? <ChevronDown size={15} /> : <ChevronRight size={15} />}
          </button>
          {editingId === track.id ? (
            <input
              className="track-name-input cab-name-input" value={editName} autoFocus
              onChange={(e) => setEditName(e.target.value)} onBlur={commitRename}
              onKeyDown={(e) => { if (e.key === 'Enter') commitRename(); if (e.key === 'Escape') setEditingId(null); e.stopPropagation(); }}
              onClick={(e) => e.stopPropagation()}
            />
          ) : (
            <Marquee className="cab-title" title={`${track.name} · ${allInst[track.instrument]?.label || track.instrument || ''}\nDouble-click to rename, right-click for options`}
              onDoubleClick={(e) => { e.stopPropagation(); startRename(track); }}>{track.name}</Marquee>
          )}
          {track.solo && <span className="cab-solo" title="Solo">S</span>}
          {speaker(audible, track.muted ? 'Muted: click to unmute' : silencedBySolo ? 'Silent: another track is soloed. Click to mute' : 'Click to mute', () => onToggleMute(track.id))}
          <button className="cab-more" title="Track options" onClick={(e) => menuFromButton(e, 'track', track.id)}><MoreVertical size={15} /></button>
        </div>
        {open && (
          <div className="cab-body">
            <input
              type="range" className="track-slider cab-slider" min={0} max={100} value={Math.round(track.volume * 100)}
              onChange={(e) => onSetVolume(track.id, Number(e.target.value) / 100)} title="Volume"
              onClick={(e) => e.stopPropagation()}
            />
            <NumField className="cab-num" value={Math.round(track.volume * 100)} min={0} max={100} onCommit={(n) => onSetVolume(track.id, n / 100)} />
            {optionsOpen.has(track.id) && (
              <div className="cab-options" onClick={(e) => e.stopPropagation()}>
                <TrackControls
                  track={track} isActive={isActive}
                  onToggleMute={onToggleMute} onToggleSolo={onToggleSolo} onSetVolume={onSetVolume}
                  onToggleVisible={onToggleVisible} onSetBgOpacity={onSetBgOpacity} onSetTrackScheme={onSetTrackScheme} onSetTrackSetup={onSetTrackSetup}
                  sessionSchemes={sessionSchemes} missingAudioIds={missingAudioIds} onLoadAudio={onLoadAudio}
                  onSetAudioOptions={onSetAudioOptions} onNudgeBpm={onNudgeBpm} onDetectTempo={onDetectTempo} bpm={bpm}
                  onAutoSync={onAutoSync} onClearSyncPoints={onClearSyncPoints}
                />
              </div>
            )}
          </div>
        )}
      </div>
    );
  };

  const out = [];
  const done = new Set();
  tracks.forEach((track, index) => {
    const grp = track.groupId ? groupById(track.groupId) : null;
    if (!grp) { out.push(renderTrack(track, index, null)); return; }
    if (done.has(grp.id)) return;
    done.add(grp.id);
    const members = tracks.map((t, i) => ({ t, i })).filter(o => o.t.groupId === grp.id);
    const gMuted = members.every(o => o.t.muted);
    const gVol = Math.round(Math.max(...members.map(o => o.t.volume)) * 100);
    out.push(
      <div key={`g-${grp.id}`} className={`cab-card cab-group${grp.collapsed ? '' : ' open'}`} style={{ '--cab-c': grp.colour }} onContextMenu={(e) => openGroupMenu(e, grp.id)}>
        <div className="cab-row">
          <button className="cab-caret" title={grp.collapsed ? 'Expand group' : 'Collapse group'} onClick={() => onToggleTrackGroup(grp.id)}>
            {grp.collapsed ? <ChevronRight size={15} /> : <ChevronDown size={15} />}
          </button>
          <Marquee className="cab-title cab-group-title" title="Double-click to rename, right-click for options"
            onDoubleClick={() => { const n = window.prompt('Group name', grp.name); if (n && n.trim()) onRenameTrackGroup(grp.id, n.trim()); }}>{grp.name}</Marquee>
          <span className="cab-count">{members.length}</span>
          {speaker(!gMuted, gMuted ? 'Group muted: click to unmute' : 'Click to mute the whole group', () => onTrackGroupFlag(grp.id, 'muted'))}
          <button className="cab-more" title="Group options" onClick={(e) => menuFromButton(e, 'group', grp.id)}><MoreVertical size={15} /></button>
        </div>
        {!grp.collapsed && (
          <div className="cab-group-vol" onClick={(e) => e.stopPropagation()}>
            <input type="range" className="track-slider cab-slider" min={0} max={100} value={gVol}
              onChange={(e) => onTrackGroupSet && onTrackGroupSet(grp.id, 'volume', Number(e.target.value) / 100)} title="Volume of the whole group (the balance between its tracks is kept)" />
            <NumField className="cab-num" value={gVol} min={0} max={100} onCommit={(n) => onTrackGroupSet && onTrackGroupSet(grp.id, 'volume', n / 100)} />
          </div>
        )}
        {!grp.collapsed && <div className="cab-group-kids">{members.map(o => <Fragment key={o.t.id}>{renderTrack(o.t, o.i, grp)}</Fragment>)}</div>}
      </div>
    );
  });

  return (
    <div className="cab-panel">
      {selectedTrackIds.size > 1 && (
        <div className="cab-selbar">
          <span>{selectedTrackIds.size} tracks selected</span>
          <button onClick={() => onGroupTracks()} title="Put the selected tracks in one group (Ctrl+G)">Group</button>
          {tracks.some(t => selectedTrackIds.has(t.id) && t.groupId) && <button onClick={() => onUngroupTracks()} title="Take the selected tracks out of their group (Ctrl+Shift+G)">Ungroup</button>}
          <button onClick={() => onSelectTrack(activeTrackId, 'single')} title="Clear the selection">Clear</button>
        </div>
      )}
      <div className="cab-list">{out}</div>
      <button className="cab-add" onClick={onAddTrack} title="Add track"><Plus size={14} /> Add track</button>

      <TrackMenu
        menu={ctxMenu} onClose={() => setCtxMenu(null)} tracks={tracks} trackGroups={trackGroups} selectedTrackIds={selectedTrackIds}
        onGroupTracks={onGroupTracks} onUngroupTracks={onUngroupTracks} onDuplicateTrack={onDuplicateTrack}
        onLoadAudio={onLoadAudio} missingAudioIds={missingAudioIds} onTranscribe={onTranscribe} onLearn={onLearn}
        onTogglePhantomShow={onTogglePhantomShow} onTogglePhantomEdit={onTogglePhantomEdit} onToggleHeat={onToggleHeat} heatTracks={heatTracks}
        onRemoveAudio={onRemoveAudio} onAskDelete={askDelete}
        onRename={(id) => { const t = tracks.find(x => x.id === id); if (t) { startRename(t); patch(id, { collapsed: false }); } }}
        onOptions={(id) => { setOptionsOpen(prev => { const n = new Set(prev); if (n.has(id)) n.delete(id); else n.add(id); return n; }); patch(id, { collapsed: false }); }}
        optionsOpenIds={optionsOpen}
        onToggleMute={onToggleMute} onToggleSolo={onToggleSolo}
        trackColourOf={(t) => trackColour(t, tracks.indexOf(t), t.groupId ? groupById(t.groupId) : null)}
        onSetTrackColour={(id, c) => patch(id, { colour: c })}
        onRenameTrackGroup={onRenameTrackGroup} onToggleTrackGroup={onToggleTrackGroup}
        onSetTrackGroupColour={onSetTrackGroupColour} onRemoveTrackGroup={onRemoveTrackGroup}
      />

      {confirmDelete && (
        <ConfirmDialog
          message={confirmDelete.message || (confirmDelete.notes?.length ? `Delete track "${confirmDelete.name}" with ${confirmDelete.notes.length} note${confirmDelete.notes.length !== 1 ? 's' : ''}?` : `Delete track "${confirmDelete.name}"?`)}
          onConfirm={() => { onDeleteTrack(confirmDelete.id); setConfirmDelete(null); }}
          onCancel={() => setConfirmDelete(null)}
        />
      )}
    </div>
  );
}
