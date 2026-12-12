
package com.eventdriven.inventory.service;

import com.eventdriven.inventory.entity.Inventory;
import com.eventdriven.inventory.event.OrderCreatedEvent;
import com.eventdriven.inventory.event.OrderItemEvent;
import com.eventdriven.inventory.repository.InventoryRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class InventoryReservationTransaction {

    private final InventoryRepository inventoryRepository;

    @Transactional(rollbackFor = Exception.class)
    public void reserve(OrderCreatedEvent event) {
        for (OrderItemEvent item : event.getItems()) {
            Inventory inventory = inventoryRepository
                    .findByProductId(item.getProductId())
                    .orElseThrow(() -> new RuntimeException(
                            "Product not found: " + item.getProductId()));

            if (!inventory.hasAvailableStock(item.getQuantity())) {
                throw new RuntimeException(
                        "Insufficient stock for product: " + item.getProductName());
            }

            inventory.reserveStock(item.getQuantity());
            inventoryRepository.save(inventory);
        }
    }
}
