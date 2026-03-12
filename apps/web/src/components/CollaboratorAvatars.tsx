import { useEffect, useState } from 'react'
import type { Awareness } from 'y-protocols/awareness'

interface UserState {
  name: string
  color: string
}

interface CollaboratorAvatarsProps {
  awareness: Awareness | null
}

export function CollaboratorAvatars({ awareness }: CollaboratorAvatarsProps) {
  const [users, setUsers] = useState<UserState[]>([])

  useEffect(() => {
    if (!awareness) return

    const update = () => {
      const states: UserState[] = []
      awareness.getStates().forEach((state, clientId) => {
        if (clientId !== awareness.clientID && state['user']) {
          states.push(state['user'] as UserState)
        }
      })
      setUsers(states)
    }

    awareness.on('change', update)
    update()

    return () => awareness.off('change', update)
  }, [awareness])

  if (users.length === 0) return null

  return (
    <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
      {users.map((user, i) => (
        <div
          key={i}
          title={user.name}
          style={{
            width: '24px',
            height: '24px',
            borderRadius: '50%',
            background: user.color,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '11px',
            color: 'white',
            fontWeight: 600,
          }}
        >
          {user.name[0]?.toUpperCase()}
        </div>
      ))}
    </div>
  )
}
