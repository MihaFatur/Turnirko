/* Zahteva za predogled ali prenos uradnega zreba iz Stupe (samo admin).

   idDogodkaStupe - dogodek pri Stupi; po prvem prenosu ga dolocata turnir in povezava
   posnetek       - oznaka posnetka iz predogleda: prenos zapise natanko tisto, kar je
                    admin videl. Pri predogledu null = naredi svez posnetek.
   odlocitve      - istovetnost dvomljivih igralcev (glej UvozZahtevaDto)
   kategorije     - katere kategorije prenesti (null = vse)
   prevzemiIzide  - kategorije, pri katerih se manjkajoci izidi skupin prevzamejo iz
                    Stupe, preden se prenese izlocilni del */
package si.turnirko.dto;

import java.util.List;

public record PrenosZrebaZahtevaDto(
        Long idDogodkaStupe,
        String posnetek,
        List<UvozZahtevaDto.Odlocitev> odlocitve,
        List<Long> kategorije,
        List<Long> prevzemiIzide
) {}
