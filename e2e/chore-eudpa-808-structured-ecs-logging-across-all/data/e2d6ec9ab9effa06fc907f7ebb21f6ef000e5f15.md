# Instructions

- Following Playwright test failed.
- Explain why, be concise, respect Playwright best practices.
- Provide a snippet of code with the fix, if possible.

# Test info

- Name: admin-animals/e2e/features/outbox-event-notification.spec.ts >> Notification outbox event >> records a NotificationSubmitted outbox event on UI submission
- Location: tests/admin-animals/e2e/features/outbox-event-notification.spec.ts:20:3

# Error details

```
Test timeout of 90000ms exceeded.
```

```
Error: locator.fill: Test timeout of 90000ms exceeded.
Call log:
  - waiting for getByRole('region', { name: 'Bos taurus (Domestic Cattle)', exact: true }).getByLabel('Tattoo', { exact: true })

```

# Page snapshot

```yaml
- generic [ref=f12e1]:
  - link "Skip to main content" [ref=f12e2] [cursor=pointer]:
    - /url: "#main-content"
  - banner [ref=f12e3]:
    - link [ref=f12e7] [cursor=pointer]:
      - /url: https://www.gov.uk/
      - img "GOV.UK" [ref=f12e8]
    - region "Service information" [ref=f12e21]:
      - generic [ref=f12e23]:
        - link "Import notification service" [ref=f12e25] [cursor=pointer]:
          - /url: /live-animals
        - navigation "Menu" [ref=f12e26]:
          - list [ref=f12e27]:
            - listitem [ref=f12e28]:
              - link [ref=f12e29] [cursor=pointer]:
                - /url: /live-animals
                - strong [ref=f12e30]: Dashboard
            - listitem [ref=f12e31]:
              - link "Address book" [ref=f12e32] [cursor=pointer]:
                - /url: http://localhost:3002/address-book
            - listitem [ref=f12e33]:
              - link "Manage account" [ref=f12e34] [cursor=pointer]:
                - /url: "#"
            - listitem [ref=f12e35]:
              - link "Log out" [ref=f12e36] [cursor=pointer]:
                - /url: /auth/sign-out
  - generic [ref=f12e37]:
    - paragraph [ref=f12e39]:
      - strong [ref=f12e40]: Alpha
      - generic [ref=f12e41]:
        - text: This is a new service. Help us improve it and
        - link "give your feedback by email" [ref=f12e42] [cursor=pointer]:
          - /url: mailto:APHAServiceDesk@apha.gov.uk
        - text: .
    - paragraph [ref=f12e44]:
      - strong [ref=f12e45]:
        - generic [ref=f12e46]: "This page’s status:"
        - text: Detailing
        - generic [ref=f12e47]: .
      - generic [ref=f12e48]: We’re keeping this page. We’re still working out the detail.
    - link "Back" [ref=f12e49] [cursor=pointer]:
      - /url: /live-animals/notifications/GBN-AG-26-7YTMTT
    - main [ref=f12e50]:
      - generic [ref=f12e52]:
        - generic [ref=f12e53]:
          - strong [ref=f12e54]: Draft
          - text: GBN-AG-26-7YTMTT
        - generic [ref=f12e56]:
          - generic [ref=f12e57]: About the consignment
          - heading "Identification details" [level=1] [ref=f12e58]
          - generic [ref=f12e59]: You must add all animal identification details before the consignment arrives at the port of entry.
        - table "Selected commodities" [ref=f12e60]:
          - caption [ref=f12e61]: Selected commodities
          - rowgroup [ref=f12e62]:
            - row [ref=f12e63]:
              - columnheader "Commodity code" [ref=f12e64]
              - columnheader "Species" [ref=f12e65]
              - columnheader "Number of animals" [ref=f12e66]
              - columnheader "Actions" [ref=f12e67]
          - rowgroup [ref=f12e69]:
            - row [ref=f12e70]:
              - cell "0102" [ref=f12e71]
              - cell "Bos taurus (Domestic Cattle)" [ref=f12e72]
              - cell "1" [ref=f12e73]
              - cell [ref=f12e74]:
                - link "Change 0102 Bos taurus (Domestic Cattle)" [ref=f12e75] [cursor=pointer]:
                  - /url: /live-animals/notifications/GBN-AG-26-7YTMTT/commodities?return=commodities%2Fidentification&from=overview
                  - text: Change
                  - generic [ref=f12e76]: 0102 Bos taurus (Domestic Cattle)
        - paragraph [ref=f12e77]:
          - link "Add another commodity" [ref=f12e78] [cursor=pointer]:
            - /url: /live-animals/notifications/GBN-AG-26-7YTMTT/commodities?return=commodities%2Fidentification&from=overview
        - generic [ref=f12e79]:
          - button [aria-hidden] [ref=f12e80]: Save and finish
          - heading "0102" [level=2] [ref=f12e81]
          - region "Bos taurus (Domestic Cattle)" [ref=f12e82]:
            - generic [ref=f12e83]:
              - heading "Bos taurus (Domestic Cattle)" [level=3] [ref=f12e84]
              - list [ref=f12e85]:
                - listitem [ref=f12e86]:
                  - link "Change number of animals Bos taurus (Domestic Cattle)" [ref=f12e87] [cursor=pointer]:
                    - /url: /live-animals/notifications/GBN-AG-26-7YTMTT/consignment-details?from=overview%2Ccommodities%2Fidentification
                    - text: Change number of animals
                    - generic [ref=f12e88]: Bos taurus (Domestic Cattle)
            - generic [ref=f12e91]:
              - heading "Enter details for Bos taurus (Domestic Cattle) 1 of 1" [level=4] [ref=f12e92]
              - generic [ref=f12e93]:
                - generic [ref=f12e94]: Passport
                - textbox "Passport" [active] [ref=f12e95]: PASSPORT-0001
              - generic [ref=f12e96]:
                - generic [ref=f12e97]: Ear tag
                - textbox "Ear tag" [ref=f12e98]: UK123456789012
              - generic [ref=f12e99]:
                - generic [ref=f12e100]: Identification number
                - textbox "Identification number" [ref=f12e101]
          - generic [ref=f12e102]:
            - button "Save and continue" [ref=f12e103] [cursor=pointer]
            - button "Save and return to overview" [ref=f12e104] [cursor=pointer]
          - paragraph [ref=f12e105]:
            - link "Cancel and return to overview" [ref=f12e106] [cursor=pointer]:
              - /url: /live-animals/notifications/GBN-AG-26-7YTMTT
  - contentinfo [ref=f12e107]:
    - generic [ref=f12e120]:
      - generic [ref=f12e121]:
        - heading "Support links" [level=2] [ref=f12e122]
        - list [ref=f12e123]:
          - listitem [ref=f12e124]:
            - link "Privacy" [ref=f12e125] [cursor=pointer]:
              - /url: https://www.gov.uk/help/privacy-notice
          - listitem [ref=f12e126]:
            - link "Cookies" [ref=f12e127] [cursor=pointer]:
              - /url: https://www.gov.uk/help/cookies
          - listitem [ref=f12e128]:
            - link "Accessibility statement" [ref=f12e129] [cursor=pointer]:
              - /url: https://www.gov.uk/help/accessibility-statement
        - generic [ref=f12e132]:
          - text: All content is available under the
          - link "Open Government Licence v3.0" [ref=f12e133] [cursor=pointer]:
            - /url: https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/
          - text: ", except where otherwise stated"
      - link "© Crown copyright" [ref=f12e135] [cursor=pointer]:
        - /url: https://www.nationalarchives.gov.uk/information-management/re-using-public-sector-information/uk-government-licensing-framework/crown-copyright/
```

# Test source

```ts
  470 |       date: answers.arrivalDate,
  471 |       means: answers.meansOfTransport.display,
  472 |       port: answers.pointOfEntry.display,
  473 |       transportId: answers.transportIdentification,
  474 |       documentReference: answers.transportDocumentReference,
  475 |     });
  476 |     if (answers.transitedCountries) {
  477 |       await this.animalsPages.overview.task('Transit countries').click();
  478 |       await this.animalsPages.transitedCountries.heading.waitFor(pageLoadWait);
  479 |       for (const country of answers.transitedCountries) {
  480 |         await this.animalsPages.transitedCountries.addCountry(country.display);
  481 |       }
  482 |       await this.animalsPages.transitedCountries.saveAndReturnToOverview.click();
  483 |       await this.animalsPages.overview.heading.waitFor(pageLoadWait);
  484 |     }
  485 |     await this.animalsPages.overview.task('Transport details').click();
  486 |     await this.animalsPages.transporter.heading.waitFor(pageLoadWait);
  487 |     await this.animalsPages.transporter.chooseTransporter(answers.transporter.display);
  488 |     await this.animalsPages.transporter.saveAndReturnToOverview.click();
  489 |     await this.animalsPages.overview.heading.waitFor(pageLoadWait);
  490 |   }
  491 | 
  492 |   async answerAccompanyingDocument(answers: NotificationAnswers = MANDATORY_ANSWERS): Promise<void> {
  493 |     if (!answers.accompanyingDocument) return;
  494 |     await this.animalsPages.overview.task('Upload documents').click();
  495 |     await this.animalsPages.accompanyingDocuments.heading.waitFor(pageLoadWait);
  496 |     await this.animalsPages.accompanyingDocuments.uploadDocumentAndWaitForScan(answers.accompanyingDocument);
  497 |     await this.openCurrentOverview();
  498 |   }
  499 | 
  500 |   async completeAnswerSections(answers: NotificationAnswers = MANDATORY_ANSWERS): Promise<void> {
  501 |     assertConsistentAnswers(answers);
  502 |     await this.answerOrigin(answers);
  503 |     await this.answerCommodity(answers);
  504 |     await this.answerAnimalIdentification(answers);
  505 |     await this.answerReasonAndAdditionalDetails(answers);
  506 |     await this.answerAddresses(answers);
  507 |     await this.answerTransport(answers);
  508 |     await this.answerAccompanyingDocument(answers);
  509 |   }
  510 | 
  511 |   async toCommoditySelection(): Promise<void> {
  512 |     await this.startNotification();
  513 |     await this.animalsPages.overview.task('What are you importing?').click();
  514 |     await this.animalsPages.commoditySelection.heading.waitFor(pageLoadWait);
  515 |   }
  516 | 
  517 |   async toConsignmentDetails(speciesList: CommodityLine[] = [MANDATORY_ANSWERS.commodityLines[0].species]): Promise<void> {
  518 |     await this.toCommoditySelection();
  519 |     await this.chooseSpeciesAndOpenDetails(speciesList);
  520 |   }
  521 | 
  522 |   async toOverviewWithSavedCounts(counts: { animals: string; packages: string }): Promise<void> {
  523 |     await this.toConsignmentDetails();
  524 |     await this.animalsPages.consignmentDetails.numberOfAnimals.fill(counts.animals);
  525 |     await this.animalsPages.consignmentDetails.numberOfPackages.fill(counts.packages);
  526 |     await this.saveCountsAndReturnToOverview();
  527 |   }
  528 | 
  529 |   async toConsignmentDetailsWithSavedCounts(counts: { animals: string; packages: string }): Promise<void> {
  530 |     await this.toOverviewWithSavedCounts(counts);
  531 |     await this.openCommodityDetailsFromOverview();
  532 |   }
  533 | 
  534 |   async addCommodityToCurrentNotificationAndFillEveryAnimalCountToOne(line: CommodityLine): Promise<void> {
  535 |     await this.openCurrentOverview();
  536 |     await this.animalsPages.overview.task('What are you importing?').click();
  537 |     await this.chooseSpeciesAndOpenDetails([line]);
  538 |     await this.animalsPages.consignmentDetails.fillEveryAnimalCount('1');
  539 |     await this.saveCountsAndReturnToOverview();
  540 |   }
  541 | 
  542 |   async toAnimalIdentification(): Promise<void> {
  543 |     await this.startNotification();
  544 |     await this.answerCommodity();
  545 |     await this.openIdentificationFromOverview();
  546 |   }
  547 | 
  548 |   async toAnimalIdentificationWithCounts(speciesCounts: SpeciesAnimalCount[]): Promise<void> {
  549 |     await this.chooseSpeciesAndSaveAnimalCountsToOverview(speciesCounts);
  550 |     await this.openIdentificationFromOverview();
  551 |   }
  552 | 
  553 |   async toReviewWithAnimalCounts(speciesCounts: SpeciesAnimalCount[]): Promise<void> {
  554 |     await this.chooseSpeciesAndSaveAnimalCountsToOverview(speciesCounts);
  555 |     await this.openReviewFromOverview();
  556 |   }
  557 | 
  558 |   private async fillAnimalIdentifiers(card: Locator, identifiers: AnimalIdentifiers): Promise<void> {
  559 |     const { animalIdentification: identification } = this.animalsPages;
  560 |     if (identifiers.earTag) {
  561 |       await identification.cardEarTag(card).fill(identifiers.earTag);
  562 |     }
  563 |     if (identifiers.passportNumber) {
  564 |       await identification.cardPassport(card).fill(identifiers.passportNumber);
  565 |     }
  566 |     if (identifiers.microchip) {
  567 |       await identification.cardMicrochip(card).fill(identifiers.microchip);
  568 |     }
  569 |     if (identifiers.tattoo) {
> 570 |       await identification.cardTattoo(card).fill(identifiers.tattoo);
      |                                             ^ Error: locator.fill: Test timeout of 90000ms exceeded.
  571 |     }
  572 |     if (identifiers.identificationDetails) {
  573 |       await identification.cardIdentificationDetails(card).fill(identifiers.identificationDetails);
  574 |     }
  575 |     if (identifiers.description) {
  576 |       await identification.cardDescription(card).fill(identifiers.description);
  577 |     }
  578 |   }
  579 | 
  580 |   private async saveAnimalOn(card: Locator): Promise<void> {
  581 |     const { animalIdentification: identification } = this.animalsPages;
  582 |     await identification.cardSaveControl(card).or(identification.saveAndContinue).first().click();
  583 |   }
  584 | 
  585 |   async saveAnimalIdentifiers(card: Locator, identifiers: AnimalIdentifiers): Promise<void> {
  586 |     await this.fillAnimalIdentifiers(card, identifiers);
  587 |     await this.saveAnimalOn(card);
  588 |   }
  589 | 
  590 |   async openPermanentAddress(): Promise<void> {
  591 |     await this.animalsPages.addresses.addPermanentAddress.click();
  592 |     await this.animalsPages.permanentAddress.heading.waitFor(pageLoadWait);
  593 |   }
  594 | 
  595 |   async toPermanentAddress(answers: NotificationAnswers): Promise<void> {
  596 |     await this.toConsignmentAddresses(answers, () => this.answerAnimalIdentification(answers));
  597 |     await this.openPermanentAddress();
  598 |   }
  599 | 
  600 |   /** Answers the permanent address page for every animal that needs one, applying each animal's
  601 |    * own answer when the caller gives one and otherwise that line's single answer, then saves
  602 |    * back to the consignment addresses page. */
  603 |   async answerPermanentAddresses(
  604 |     commodityLineAnswers: CommodityLineAnswer[] = MANDATORY_ANSWERS.commodityLines,
  605 |     addressPerAnimal: PermanentAddressAnswer[] = [],
  606 |   ): Promise<void> {
  607 |     const linesNeedingAddress = commodityLineAnswers.filter((line) => line.permanentAddress);
  608 |     if (linesNeedingAddress.length === 0) {
  609 |       return;
  610 |     }
  611 |     await this.openPermanentAddress();
  612 |     const { permanentAddress: addressPage } = this.animalsPages;
  613 |     let cardsAnswered = 0;
  614 |     for (const line of linesNeedingAddress) {
  615 |       await expect(addressPage.cardsFor(line.species).first()).toBeVisible();
  616 |       const cardCount = await addressPage.cardsFor(line.species).count();
  617 |       for (let animal = 1; animal <= cardCount; animal += 1) {
  618 |         const card = addressPage.card(line.species, animal);
  619 |         const address = addressPerAnimal[cardsAnswered] ?? line.permanentAddress;
  620 |         if (address.origin === 'placeOfDestination') {
  621 |           await addressPage.selectPlaceOfDestination(card);
  622 |         } else {
  623 |           await addressPage.selectNewAddress(card);
  624 |           await addressPage.fillNewAddress(address, card);
  625 |         }
  626 |         cardsAnswered += 1;
  627 |       }
  628 |     }
  629 |     await addressPage.saveAndContinue.click();
  630 |     await this.animalsPages.addresses.heading.waitFor(pageLoadWait);
  631 |   }
  632 | 
  633 |   async toConsignmentAddresses(answers: NotificationAnswers = MANDATORY_ANSWERS, afterCommodity?: () => Promise<void>): Promise<void> {
  634 |     await this.startNotification();
  635 |     await this.answerCommodity(answers);
  636 |     if (afterCommodity) {
  637 |       await afterCommodity();
  638 |     }
  639 |     await this.animalsPages.overview.task(CONSIGNMENT_ADDRESSES).click();
  640 |     await this.animalsPages.addresses.heading.waitFor(pageLoadWait);
  641 |   }
  642 | 
  643 |   async toImportReason(): Promise<void> {
  644 |     await this.startNotification();
  645 |     await this.answerCommodity();
  646 |     await this.animalsPages.overview.task(IMPORT_REASON_TASK).click();
  647 |     await this.animalsPages.importReason.heading.waitFor(pageLoadWait);
  648 |   }
  649 | 
  650 |   async toAdditionalDetails(): Promise<void> {
  651 |     await this.toImportReason();
  652 |     await this.animalsPages.importReason.reason(importReasons.internalMarket.display).check();
  653 |     await this.animalsPages.importReason.purpose(internalMarketPurposes.breeding.display).check();
  654 |     await this.animalsPages.importReason.saveAndReturnToOverview.click();
  655 |     await this.animalsPages.overview.heading.waitFor(pageLoadWait);
  656 |     await this.openAdditionalDetailsFromOverview();
  657 |   }
  658 | 
  659 |   async toAdditionalDetailsOfCurrentNotification(): Promise<void> {
  660 |     await this.openCurrentOverview();
  661 |     await this.openAdditionalDetailsFromOverview();
  662 |   }
  663 | 
  664 |   async toConsignmentAddressesWithSourcePartiesChosen(parties: PartyAnswer[]): Promise<void> {
  665 |     await this.toConsignmentAddresses();
  666 |     await this.addParties(parties);
  667 |   }
  668 | 
  669 |   async toConsignmentAddressesOfCurrentNotification(): Promise<void> {
  670 |     await this.openCurrentOverview();
```