# Everyday commands

```powershell
.\scripts\docker-up.ps1                  # start everything (resets the chain and the database)
.\scripts\docker-down.ps1 -keep-data     # stop, keep data
.\scripts\docker-down.ps1                # stop, delete data
.\scripts\docker-logs.ps1 backend -Follow
docker-compose restart backend
.\scripts\copy-abis.ps1                  # copy ABIs to both frontends after a contract change
docker exec -it nft-marketplace-postgres psql -U postgres -d nft_marketplace
```

After editing a contract, run `npx hardhat compile` and `npx hardhat test` in `contracts/`, then `npx tsx scripts/docker-deploy-contracts.ts` (deploys and copies the ABIs) and `docker-compose restart backend`.
