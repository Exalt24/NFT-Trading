import { expect } from 'chai';
import { network } from 'hardhat';

// A seller that is a contract gets paid inside buyNFT, and its receive function calls buyNFT again.
// Each test drives that attack and checks what the marketplace did with the second call.
describe('Marketplace reentrancy', function () {
  async function fixture() {
    const { ethers } = await network.connect();
    const [owner, buyer] = await ethers.getSigners();

    const nft = await (await ethers.getContractFactory('GameNFT')).deploy(owner.address);
    const market = await (await ethers.getContractFactory('Marketplace')).deploy(owner.address);
    const seller = await (await ethers.getContractFactory('ReentrantSeller')).deploy(await market.getAddress());

    const nftAddress = await nft.getAddress();
    const sellerAddress = await seller.getAddress();

    // The attacker contract owns tokens 1 and 2 and lists both.
    await nft.mint(sellerAddress, 'ipfs://QmReentrant1');
    await nft.mint(sellerAddress, 'ipfs://QmReentrant2');
    const bigPrice = ethers.parseEther('1');
    const smallPrice = ethers.parseEther('0.1');
    await seller.list(nftAddress, 1n, bigPrice);
    await seller.list(nftAddress, 2n, smallPrice);

    return { ethers, nft, market, seller, buyer, nftAddress, sellerAddress, bigPrice, smallPrice };
  }

  it('blocks a second purchase of a different listing made from the seller payout', async function () {
    const { networkHelpers } = await network.connect();
    const { nft, market, seller, buyer, nftAddress, sellerAddress, bigPrice, smallPrice } =
      await networkHelpers.loadFixture(fixture);

    await seller.arm(nftAddress, 2n, smallPrice);
    await market.connect(buyer).buyNFT(nftAddress, 1n, { value: bigPrice });

    expect(await seller.reentered()).to.equal(false);
    expect(await nft.ownerOf(1n)).to.equal(buyer.address);
    // The listing the attacker tried to reach is untouched and still belongs to the attacker.
    expect(await nft.ownerOf(2n)).to.equal(sellerAddress);
    expect((await market.getListing(nftAddress, 2n)).isActive).to.equal(true);
  });

  it('pays the seller exactly once and keeps the fee accounting right after the attack attempt', async function () {
    const { networkHelpers } = await network.connect();
    const { ethers, market, seller, buyer, nftAddress, sellerAddress, bigPrice, smallPrice } =
      await networkHelpers.loadFixture(fixture);

    await seller.arm(nftAddress, 2n, smallPrice);
    const before = await ethers.provider.getBalance(sellerAddress);
    await market.connect(buyer).buyNFT(nftAddress, 1n, { value: bigPrice });
    const after = await ethers.provider.getBalance(sellerAddress);

    const fee = (bigPrice * 250n) / 10000n;
    const royalty = (bigPrice * 250n) / 10000n; // the default 2.5% goes to the NFT owner, not the seller
    expect(after - before).to.equal(bigPrice - fee - royalty);
    expect(await market.collectedFees()).to.equal(fee);
  });
});
