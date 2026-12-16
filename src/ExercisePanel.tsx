import { FileText, Folder, FolderUp, Terminal } from 'lucide-react';
import { allocationTotals, exerciseLabels, permissionGroups, permissionMode, type Exercise, type ExerciseAnswer } from './exercises';

type Props = {
  exercise: Exercise;
  answer: ExerciseAnswer;
  onChange: (answer: ExerciseAnswer) => void;
  disabled: boolean;
};

function FileBrowser({ exercise, answer, onChange }: Props & { exercise: Extract<Exercise, { kind: 'files' }> }) {
  const folder = answer.values?.folder ?? '/';
  const currentFile = answer.values?.preview;
  const prefix = folder === '/' ? '/' : folder + '/';
  const children = [...new Set(Object.keys(exercise.files)
    .filter((path) => path.startsWith(prefix))
    .map((path) => prefix + path.slice(prefix.length).split('/')[0]))].sort();
  return (
    <div className="exercise-files">
      <div>
        <div className="exercise-path">
          <button type="button" aria-label="상위 폴더" disabled={folder === '/'} onClick={() => onChange({
            ...answer, values: { folder: folder.slice(0, folder.lastIndexOf('/')) || '/' },
          })}><FolderUp size={16} aria-hidden="true" /></button>
          <code>{folder}</code>
        </div>
        <ul className="exercise-list">
          {children.map((path) => {
            const isFile = exercise.files[path] !== undefined;
            const Icon = isFile ? FileText : Folder;
            return <li key={path}><button type="button" aria-current={path === currentFile ? 'true' : undefined} onClick={() => onChange({
              ...answer, values: isFile ? { folder, preview: path } : { folder: path },
            })}><Icon size={15} aria-hidden="true" />{path.slice(prefix.length)}{isFile ? '' : '/'}</button></li>;
          })}
        </ul>
      </div>
      <div className="exercise-preview">
        {currentFile ? <>
          <code>{currentFile}</code>
          <pre className="exercise-terminal">{exercise.files[currentFile]}</pre>
          <button type="button" className="secondary" onClick={() => onChange({ ...answer, text: currentFile })}>이 파일 지정</button>
        </> : <p>파일을 열어 내용을 확인하세요.</p>}
        <p className="exercise-stat" aria-live="polite">제출할 파일 {answer.text ? <code>{answer.text}</code> : '미지정'}</p>
      </div>
    </div>
  );
}

function ExerciseInput(props: Props) {
  const { exercise, answer, onChange } = props;
  const { text = '', selected = [], values = {} } = answer;
  const updateValue = (key: string, value: string) => onChange({ ...answer, values: { ...values, [key]: value } });
  const toggle = (key: string) => onChange({
    ...answer, selected: selected.includes(key) ? selected.filter((item) => item !== key) : [...selected, key],
  });

  switch (exercise.kind) {
    case 'files':
      return <FileBrowser {...props} exercise={exercise} />;
    case 'command':
      return <label className="exercise-input">{exercise.prompt}
        <span className="exercise-command"><Terminal size={17} aria-hidden="true" /><input className="exercise-terminal" spellCheck={false}
          autoCapitalize="none" autoComplete="off" value={text} onChange={(event) => onChange({ text: event.target.value })} /></span>
      </label>;
    case 'logs':
      return <div className="exercise-log exercise-terminal">
        {exercise.lines.map((line, index) => <label key={line}>
          <input type="checkbox" checked={selected.includes(String(index))} onChange={() => toggle(String(index))} />
          <span>{line}</span>
        </label>)}
      </div>;
    case 'order':
      return <div className="exercise-order">
        <div><h3>남은 작업</h3><ul className="exercise-list">
          {Object.entries(exercise.steps).filter(([id]) => !selected.includes(id)).map(([id, step]) => (
            <li key={id}><button type="button" onClick={() => toggle(id)} aria-label={`${step} 추가`}>{step}</button></li>
          ))}
        </ul></div>
        <div><h3>실행 순서</h3>
          {selected.length === 0 && <p>작업을 누르면 순서에 추가됩니다.</p>}
          <ol className="exercise-list">
            {selected.map((id) => <li key={id}><button type="button" onClick={() => toggle(id)}
              aria-label={`${exercise.steps[id]} 순서에서 빼기`}>{exercise.steps[id]} <span aria-hidden="true">×</span></button></li>)}
          </ol>
        </div>
      </div>;
    case 'match':
      return <div className="exercise-fields">
        {Object.entries(exercise.cases).map(([id, symptom]) => <label className="exercise-input" key={id}>{symptom}
          <select value={values[id] ?? ''} onChange={(event) => updateValue(id, event.target.value)}>
            <option value="">조치 선택</option>
            {exercise.choices.map((choice) => <option key={choice}>{choice}</option>)}
          </select>
        </label>)}
      </div>;
    case 'config':
      return <label className="exercise-input">환경 설정 파일 (.env)
        <textarea className="exercise-terminal" rows={6} spellCheck={false} autoCapitalize="none" value={text}
          onChange={(event) => onChange({ text: event.target.value })} />
      </label>;
    case 'allocation': {
      const { units, cost } = allocationTotals(exercise.pools, values);
      return <>
        <div className="exercise-fields">{Object.entries(exercise.pools).map(([name, pool]) => (
          <label className="exercise-input" key={name}>{name}<small>최대 {pool.limit}개 · 작업당 {pool.cost} 크레딧</small>
            <input type="number" min={0} max={pool.limit} step={1} value={values[name] ?? ''} placeholder="0"
              onChange={(event) => updateValue(name, event.target.value)} />
          </label>
        ))}</div>
        <p className="exercise-stat" aria-live="polite">배치 {units} / {exercise.units}개 · 비용 {cost} / {exercise.budget} 크레딧</p>
      </>;
    }
    case 'permissions':
      return <>
        <div className="exercise-permissions">{Object.entries(permissionGroups).map(([group, label]) => (
          <fieldset key={group}>
            <legend>{label}</legend>
            {Object.entries({ read: '읽기 (r)', write: '쓰기 (w)', execute: '실행 (x)' }).map(([name, permission]) => {
              const key = `${group}-${name}`;
              return <label key={name}><input type="checkbox" checked={selected.includes(key)} onChange={() => toggle(key)} />{permission}</label>;
            })}
          </fieldset>
        ))}</div>
        <p className="exercise-stat" aria-live="polite">현재 8진수 권한 <code>{permissionMode(selected)}</code></p>
      </>;
  }
}

export function ExercisePanel(props: Props) {
  return <fieldset className="operational-settings exercise-panel" disabled={props.disabled}>
    <legend>{exerciseLabels[props.exercise.kind]}</legend>
    <ExerciseInput {...props} />
  </fieldset>;
}
