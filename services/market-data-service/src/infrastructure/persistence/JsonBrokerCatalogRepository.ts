import fs from "node:fs";
import type { BrokerInfo } from "@btf/shared";
import { mergeWithAllForexBrokers } from "../../domain/model/ForexBrokers.js";
import type { BrokerCatalogRepository } from "../../domain/repository/BrokerCatalogRepository.js";

export class JsonBrokerCatalogRepository implements BrokerCatalogRepository {
  constructor(private readonly filePath: string) {}

  loadBrokers(): BrokerInfo[] {
    const raw = fs.readFileSync(this.filePath, "utf-8");
    const seed = JSON.parse(raw) as BrokerInfo[];
    return mergeWithAllForexBrokers(seed);
  }
}
