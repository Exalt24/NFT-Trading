// SPDX-License-Identifier: MIT
pragma solidity ^0.8.30;

import "@openzeppelin/contracts/token/ERC721/IERC721.sol";
import "@openzeppelin/contracts/token/ERC721/IERC721Receiver.sol";
import "../Marketplace.sol";

/**
 * @title ReentrantSeller
 * @dev Test helper, never deployed with the app. A seller that is a contract: when the
 * marketplace pays it the sale proceeds, its receive function calls buyNFT again.
 * The inner call is wrapped in try/catch so the test can tell "the marketplace refused
 * the second call" (reentered stays false) from "the second call went through".
 */
contract ReentrantSeller is IERC721Receiver {
    Marketplace public immutable market;

    address public targetNft;
    uint256 public targetTokenId;
    uint256 public targetPrice;

    bool private entered;
    bool public reentered;

    constructor(Marketplace market_) {
        market = market_;
    }

    function onERC721Received(address, address, uint256, bytes calldata) external pure returns (bytes4) {
        return IERC721Receiver.onERC721Received.selector;
    }

    function list(address nft, uint256 tokenId, uint256 price) external {
        IERC721(nft).approve(address(market), tokenId);
        market.listNFT(nft, tokenId, price);
    }

    /// Which listing the receive function tries to buy while the first sale is still paying out.
    function arm(address nft, uint256 tokenId, uint256 price) external {
        targetNft = nft;
        targetTokenId = tokenId;
        targetPrice = price;
    }

    receive() external payable {
        if (entered || targetNft == address(0)) return;
        entered = true;
        try market.buyNFT{value: targetPrice}(targetNft, targetTokenId) {
            reentered = true;
        } catch {}
    }
}
