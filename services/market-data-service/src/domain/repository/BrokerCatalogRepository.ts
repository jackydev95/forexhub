import type { BrokerInfo } from "@btf/shared";

export interface BrokerCatalogRepository {
  loadBrokers(): BrokerInfo[];
}
