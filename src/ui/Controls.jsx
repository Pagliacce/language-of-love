export default function Controls({ visible, playing, onToggle, onRestart, onEdit }) {
  return (
    <div className={`controls ${visible ? 'on' : ''}`} inert={!visible}>
      <button onClick={onToggle}>{playing ? 'Pausar' : 'Continuar'}</button>
      <button onClick={onRestart}>Recomeçar</button>
      {onEdit && <button onClick={onEdit}>Personalizar</button>}
    </div>
  )
}
