import { useQuery } from '@tanstack/react-query'
import { fetchMe, type Me } from '../api/accounts'

/** Qui est connecté : data vaut null pour un visiteur. */
export function useMe() {
  return useQuery({ queryKey: ['me'], queryFn: fetchMe, retry: false, staleTime: 60_000 })
}

/**
 * Un membre à part entière : connecté, adresse confirmée (#200). null pour un visiteur ou un
 * nouveau venu qui n'a pas encore confirmé ; undefined tant qu'on ne sait pas.
 */
export function useMember(): Me | null | undefined {
  const me = useMe()
  if (me.data === undefined) return undefined
  return me.data?.verified ? me.data : null
}
