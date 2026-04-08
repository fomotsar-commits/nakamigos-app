import { useQuery } from "@tanstack/react-query";
import { useActiveCollection } from "../contexts/CollectionContext";
import { fetchCollectionOffers, fetchTraitOffers } from "../api-offers";

export function useCollectionOffers() {
  const collection = useActiveCollection();
  const slug = collection?.slug;
  const openseaSlug = collection?.openseaSlug;
  const osSlug = openseaSlug || slug;
  return useQuery({
    queryKey: ["collection-offers", osSlug],
    queryFn: () => fetchCollectionOffers(slug, { openseaSlug }),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    enabled: !!osSlug,
    retry: 2,
  });
}

export function useTraitOffers() {
  const collection = useActiveCollection();
  const slug = collection?.slug;
  const openseaSlug = collection?.openseaSlug;
  const osSlug = openseaSlug || slug;
  return useQuery({
    queryKey: ["trait-offers", osSlug],
    queryFn: () => fetchTraitOffers(slug, { openseaSlug }),
    staleTime: 30_000,
    gcTime: 5 * 60_000,
    enabled: !!osSlug,
    retry: 2,
  });
}
