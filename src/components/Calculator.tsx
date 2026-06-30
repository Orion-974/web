import { useState } from 'react'

type Props = {
  budget: number | null
  onBudget: (value: number | null) => void
  onClose: () => void
}

// Arrondit à 2 décimales (pour éviter les 0.1 + 0.2 = 0.30000004).
function round2(n: number) {
  return Math.round(n * 100) / 100
}

// Une calculatrice simple, présentée comme un gadget aimanté sur le frigo.
// Elle affiche aussi le budget maximal de la liste et ce qu'il reste.
export function Calculator({ budget, onBudget, onClose }: Props) {
  const [display, setDisplay] = useState('0')
  const [previous, setPrevious] = useState<number | null>(null)
  const [operator, setOperator] = useState<string | null>(null)
  const [fresh, setFresh] = useState(true) // le prochain chiffre repart de zéro

  function inputDigit(d: string) {
    setDisplay((cur) => (fresh || cur === '0' ? d : cur + d))
    setFresh(false)
  }

  function inputDot() {
    if (fresh) {
      setDisplay('0.')
      setFresh(false)
      return
    }
    setDisplay((cur) => (cur.includes('.') ? cur : cur + '.'))
  }

  function clearAll() {
    setDisplay('0')
    setPrevious(null)
    setOperator(null)
    setFresh(true)
  }

  function backspace() {
    setDisplay((cur) => (cur.length <= 1 ? '0' : cur.slice(0, -1)))
  }

  function apply(a: number, b: number, op: string) {
    switch (op) {
      case '+':
        return a + b
      case '−':
        return a - b
      case '×':
        return a * b
      case '÷':
        return b === 0 ? 0 : a / b
      default:
        return b
    }
  }

  function chooseOperator(op: string) {
    const current = Number(display)
    if (previous !== null && operator && !fresh) {
      const result = round2(apply(previous, current, operator))
      setPrevious(result)
      setDisplay(String(result))
    } else {
      setPrevious(current)
    }
    setOperator(op)
    setFresh(true)
  }

  function equals() {
    if (previous === null || !operator) return
    const result = round2(apply(previous, Number(display), operator))
    setDisplay(String(result))
    setPrevious(null)
    setOperator(null)
    setFresh(true)
  }

  // Reste = budget − valeur affichée (si un budget est défini).
  const remaining = budget !== null ? round2(budget - Number(display)) : null

  const keys = [
    ['C', '←', '÷'],
    ['7', '8', '9', '×'],
    ['4', '5', '6', '−'],
    ['1', '2', '3', '+'],
    ['0', '.', '='],
  ]

  function handleKey(key: string) {
    if (key >= '0' && key <= '9') inputDigit(key)
    else if (key === '.') inputDot()
    else if (key === 'C') clearAll()
    else if (key === '←') backspace()
    else if (key === '=') equals()
    else chooseOperator(key)
  }

  return (
    <div className="confirm-overlay" onClick={onClose}>
      <div className="calc" onClick={(e) => e.stopPropagation()}>
        <button className="calc__close" onClick={onClose} aria-label="Fermer">
          ✕
        </button>
        <h2 className="calc__title">Calculatrice</h2>

        <label className="calc__budget">
          Budget max
          <input
            type="number"
            min={0}
            step="any"
            placeholder="—"
            value={budget ?? ''}
            onChange={(e) =>
              onBudget(e.target.value === '' ? null : Number(e.target.value))
            }
          />
          €
        </label>

        <div className="calc__display">{display}</div>

        {remaining !== null && (
          <div
            className={
              'calc__remaining' +
              (remaining < 0 ? ' calc__remaining--over' : '')
            }
          >
            {remaining < 0
              ? `Dépassé de ${Math.abs(remaining)} €`
              : `Reste ${remaining} €`}
          </div>
        )}

        <div className="calc__keys">
          {keys.flat().map((key) => (
            <button
              key={key}
              className={
                'calc__key' +
                (key === '=' ? ' calc__key--equals' : '') +
                ('÷×−+'.includes(key) ? ' calc__key--op' : '') +
                (key === '0' || key === 'C' ? ' calc__key--wide' : '')
              }
              onClick={() => handleKey(key)}
            >
              {key}
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
