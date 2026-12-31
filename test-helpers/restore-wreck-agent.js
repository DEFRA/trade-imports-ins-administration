import { afterEach } from 'vitest'
import Wreck from '@hapi/wreck'

export function restoreWreckAgentAfterEach() {
  const originalAgents = {
    http: Wreck.agents.http,
    https: Wreck.agents.https
  }

  afterEach(() => {
    for (const [protocol, originalAgent] of Object.entries(originalAgents)) {
      if (Wreck.agents[protocol] !== originalAgent) {
        Wreck.agents[protocol].destroy()
        Wreck.agents[protocol] = originalAgent
      }
    }
  })
}
